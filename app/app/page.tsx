import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BellRing,
  Briefcase,
  CalendarClock,
  CalendarDays,
  History,
  Percent,
  Trophy,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FollowupList } from "@/components/followups/followup-list";
import { InterviewRow } from "@/components/interviews/interview-row";
import { OnboardingChecklist } from "@/components/onboarding/onboarding-checklist";
import { LocalTime } from "@/components/shared/local-time";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { formatPercent } from "@/lib/format";
import { getDashboard, getFollowups } from "@/lib/queries/dashboard";
import { getOnboardingState, getProfile } from "@/lib/queries/profile";
import { createClient } from "@/lib/supabase/server";
import { getUserTimeZone } from "@/lib/timezone";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const supabase = await createClient();
  const timeZone = await getUserTimeZone();
  const [profile, onboarding, { stats, upcoming, activity }, followups] = await Promise.all([
    getProfile(),
    getOnboardingState(),
    getDashboard(supabase, timeZone),
    getFollowups(supabase, timeZone),
  ]);
  const firstName = (profile?.full_name ?? "").trim().split(/\s+/)[0];
  const responseRate = stats.applied > 0 ? stats.responded / stats.applied : null;

  const cards = [
    { label: "Total applications", value: stats.total, icon: Briefcase, href: "/app/applications" },
    { label: "Active", value: stats.active, icon: Zap, href: "/app/pipeline" },
    {
      label: "Interviews this week",
      value: stats.interviews_this_week,
      icon: CalendarDays,
      href: "/app/interviews",
    },
    {
      label: "Offers",
      value: stats.offers,
      icon: Trophy,
      href: "/app/applications?status=offer&status=accepted",
    },
    {
      label: "Response rate",
      value: formatPercent(responseRate),
      icon: Percent,
      href: "/app/analytics",
      hint: stats.applied
        ? `${stats.responded} of ${stats.applied} applied`
        : "No applications sent yet",
    },
  ];

  return (
    <>
      <PageHeader
        title={firstName ? `Hi, ${firstName}` : "Dashboard"}
        description="Where your search stands today."
      />

      <OnboardingChecklist {...onboarding} />

      <ul className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        {cards.map(({ label, value, icon: Icon, href, hint }) => (
          <li key={label}>
            <Link
              href={href}
              className="block h-full rounded-xl focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <Card className="h-full gap-1 py-4 transition-colors hover:bg-muted/40">
                <CardContent className="px-4">
                  <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Icon className="size-3.5" aria-hidden /> {label}
                  </p>
                  <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
                  {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
                </CardContent>
              </Card>
            </Link>
          </li>
        ))}
      </ul>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card id="followups" className="scroll-mt-20">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <BellRing className="size-4" aria-hidden /> Needs follow-up
              <span className="font-normal text-muted-foreground">({followups.length})</span>
            </CardTitle>
            <Button asChild variant="ghost" size="sm">
              <Link href="/app/settings">Threshold</Link>
            </Button>
          </CardHeader>
          <CardContent>
            <FollowupList key={followups.map((f) => f.id).join()} items={followups} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <CalendarClock className="size-4" aria-hidden /> Upcoming interviews
              <span className="font-normal text-muted-foreground">(next 14 days)</span>
            </CardTitle>
            <Button asChild variant="ghost" size="sm">
              <Link href="/app/interviews">
                All <ArrowRight className="size-3.5" aria-hidden />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {upcoming.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nothing in the next two weeks.</p>
            ) : (
              <ul className="divide-y">
                {upcoming.map((r) => (
                  <InterviewRow key={r.id} round={r} />
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <History className="size-4" aria-hidden /> Recent activity
            </CardTitle>
          </CardHeader>
          <CardContent>
            {activity.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Status changes show up here.{" "}
                <Link href="/app/applications" className="underline">
                  Add an application
                </Link>{" "}
                to get started.
              </p>
            ) : (
              <ul className="divide-y">
                {activity.map((e) => (
                  <li
                    key={e.id}
                    className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm"
                  >
                    <LocalTime
                      iso={e.changed_at}
                      variant="relative"
                      className="w-28 shrink-0 text-xs text-muted-foreground"
                    />
                    <span className="min-w-0 flex-1 truncate">
                      {e.application ? (
                        <Link
                          href={`/app/applications/${e.application.id}`}
                          className="font-medium hover:underline"
                        >
                          {e.application.company?.name} · {e.application.role_title}
                        </Link>
                      ) : (
                        "Deleted application"
                      )}
                    </span>
                    <span className="flex items-center gap-1.5">
                      {e.from_status ? (
                        <>
                          <StatusBadge status={e.from_status} />
                          <ArrowRight className="size-3 text-muted-foreground" aria-label="to" />
                        </>
                      ) : (
                        <span className="text-xs text-muted-foreground">added as</span>
                      )}
                      <StatusBadge status={e.to_status} />
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
