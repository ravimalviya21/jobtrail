import { NextResponse, type NextRequest } from "next/server";
import { ROUND_TYPE_LABELS, INTERVIEW_MODE_LABELS } from "@/lib/constants";
import { buildIcs, type IcsEvent } from "@/lib/ics";
import { INTERVIEW_SELECT } from "@/lib/queries/interviews";
import { createClient } from "@/lib/supabase/server";

/**
 * GET /api/interviews/ics            → all scheduled rounds from the last 30 days onward
 * GET /api/interviews/ics?id=<uuid>  → one round
 * RLS limits results to the signed-in user's rows.
 */
export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const id = request.nextUrl.searchParams.get("id");
  let q = supabase
    .from("interview_rounds")
    .select(INTERVIEW_SELECT)
    .not("scheduled_at", "is", null);
  if (id) {
    if (!/^[0-9a-f-]{36}$/i.test(id))
      return NextResponse.json({ error: "Bad id" }, { status: 400 });
    q = q.eq("id", id);
  } else {
    q = q.gte("scheduled_at", new Date(Date.now() - 30 * 86_400_000).toISOString());
  }
  const { data, error } = await q.order("scheduled_at").limit(1000);
  if (error) return NextResponse.json({ error: "Could not load interviews" }, { status: 500 });
  if (id && !data?.length) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const origin = request.nextUrl.origin;
  const events: IcsEvent[] = (data ?? []).map((r) => {
    const company = r.application?.company?.name ?? "Interview";
    const role = r.application?.role_title ?? "";
    return {
      uid: r.id,
      start: new Date(r.scheduled_at!),
      durationMins: r.duration_mins,
      summary: `${company}: ${ROUND_TYPE_LABELS[r.round_type]} (round ${r.round_number})`,
      description: [
        role && `Role: ${role}`,
        r.mode && `Mode: ${INTERVIEW_MODE_LABELS[r.mode]}`,
        r.interviewer_names && `Interviewers: ${r.interviewer_names}`,
        r.meeting_link && `Link: ${r.meeting_link}`,
        r.notes,
        `${origin}/app/applications/${r.application_id}`,
      ]
        .filter(Boolean)
        .join("\n"),
      location: r.meeting_link ?? (r.mode ? INTERVIEW_MODE_LABELS[r.mode] : null),
      url: r.meeting_link,
      cancelled: r.outcome === "cancelled",
    };
  });

  const filename = id ? "interview.ics" : "jobtrail-interviews.ics";
  return new NextResponse(buildIcs(events, { name: "JobTrail interviews" }), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
