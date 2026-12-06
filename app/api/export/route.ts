import { NextResponse, type NextRequest } from "next/server";
import { toCsv } from "@/lib/csv/export";
import { EXPORTS, EXPORT_TYPES, type ExportType } from "@/lib/csv/export-defs";
import { createClient } from "@/lib/supabase/server";

const PAGE = 1000;

/**
 * GET /api/export?type=applications|companies|contacts|interviews
 * Streams the signed-in user's rows as CSV (RLS scopes every query), page by page.
 */
export async function GET(request: NextRequest) {
  const type = request.nextUrl.searchParams.get("type") as ExportType | null;
  if (!type || !EXPORT_TYPES.includes(type)) {
    return NextResponse.json(
      { error: `type must be one of: ${EXPORT_TYPES.join(", ")}` },
      { status: 400 },
    );
  }
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const def = EXPORTS[type];
  // Fetch the first page before responding, so a query error becomes a proper 500.
  const first = await def.page(supabase, 0, PAGE - 1);
  if (first.error) {
    console.error("[export]", first.error);
    return NextResponse.json({ error: "Export failed" }, { status: 500 });
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        // BOM so Excel opens UTF-8 (₹, accents) correctly.
        controller.enqueue(encoder.encode("﻿"));
        let rows = (first.data ?? []) as Record<string, unknown>[];
        controller.enqueue(encoder.encode(toCsv(rows, def.columns, true) + "\r\n"));
        let offset = PAGE;
        while (rows.length === PAGE) {
          const next = await def.page(supabase, offset, offset + PAGE - 1);
          if (next.error) throw next.error;
          rows = (next.data ?? []) as Record<string, unknown>[];
          if (rows.length)
            controller.enqueue(encoder.encode(toCsv(rows, def.columns, false) + "\r\n"));
          offset += PAGE;
        }
        controller.close();
      } catch (error) {
        console.error("[export]", error);
        controller.error(error);
      }
    },
  });

  const date = new Date().toISOString().slice(0, 10);
  return new NextResponse(stream, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="jobtrail-${type}-${date}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
