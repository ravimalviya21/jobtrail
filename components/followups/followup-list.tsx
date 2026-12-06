"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { AlarmClock, Check, ChevronDown } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/shared/status-badge";
import { markFollowedUp, setNextFollowup } from "@/lib/actions/applications";
import type { ApplicationStatus } from "@/lib/constants";
import { addDaysISO, formatDateOnly, pluralize, todayISO } from "@/lib/format";
import { cn } from "@/lib/utils";

export type FollowupRow = {
  id: string;
  role_title: string;
  status: ApplicationStatus;
  company_name: string;
  next_followup_on: string | null;
  reason: "scheduled" | "stale";
  days_idle: number;
};

const SNOOZES = [
  { days: 1, label: "Tomorrow" },
  { days: 3, label: "In 3 days" },
  { days: 7, label: "In a week" },
  { days: 14, label: "In 2 weeks" },
];

/** Due follow-ups with "Mark followed up" and "Snooze". Used on the dashboard and in the top-bar popover. */
export function FollowupList({
  items,
  compact = false,
}: {
  items: FollowupRow[];
  compact?: boolean;
}) {
  const [hidden, setHidden] = useState<string[]>([]);
  const [, startTransition] = useTransition();
  const visible = items.filter((i) => !hidden.includes(i.id));

  const run = (
    id: string,
    action: () => Promise<{ ok: boolean; error?: string }>,
    success: string,
  ) => {
    setHidden((h) => [...h, id]); // optimistic: drop it from the list
    startTransition(async () => {
      const res = await action();
      if (res.ok) toast.success(success);
      else {
        setHidden((h) => h.filter((x) => x !== id));
        toast.error(res.error ?? "Something went wrong");
      }
    });
  };
  const snooze = (item: FollowupRow, date: string) =>
    run(
      item.id,
      () => setNextFollowup({ id: item.id, next_followup_on: date }),
      `Snoozed until ${formatDateOnly(date)}`,
    );

  if (visible.length === 0) {
    return (
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <Check className="size-4 text-emerald-600" aria-hidden /> You’re all caught up.
      </p>
    );
  }

  return (
    <ul className={cn("divide-y", compact && "max-h-80 overflow-y-auto")}>
      {visible.map((item) => (
        <li
          key={item.id}
          className={cn("flex flex-wrap items-center gap-2", compact ? "py-2" : "py-3")}
        >
          <div className="min-w-0 flex-1">
            <Link
              href={`/app/applications/${item.id}`}
              className="block truncate text-sm font-medium hover:underline"
            >
              {item.company_name} · {item.role_title}
            </Link>
            <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              {compact ? null : <StatusBadge status={item.status} />}
              {item.reason === "scheduled"
                ? `Follow-up due ${formatDateOnly(item.next_followup_on)}`
                : `No activity for ${pluralize(item.days_idle, "day")}`}
            </p>
          </div>
          <div className="flex items-center gap-1">
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                run(item.id, () => markFollowedUp({ ids: [item.id] }), "Marked as followed up")
              }
            >
              <Check className="size-3.5" aria-hidden /> {compact ? "Done" : "Mark followed up"}
            </Button>
            <SnoozeMenu
              onSnooze={(date) => snooze(item, date)}
              label={`Snooze ${item.role_title}`}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

function SnoozeMenu({ onSnooze, label }: { onSnooze: (date: string) => void; label: string }) {
  const [custom, setCustom] = useState("");
  const today = todayISO();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size="sm" variant="ghost" aria-label={label}>
          <AlarmClock className="size-3.5" aria-hidden /> Snooze{" "}
          <ChevronDown className="size-3" aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuLabel>Remind me</DropdownMenuLabel>
        {SNOOZES.map((s) => (
          <DropdownMenuItem key={s.days} onSelect={() => onSnooze(addDaysISO(today, s.days))}>
            {s.label}
            <span className="ml-auto text-xs text-muted-foreground">
              {formatDateOnly(addDaysISO(today, s.days))}
            </span>
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <form
          className="flex gap-1 p-1"
          onSubmit={(e) => {
            e.preventDefault();
            if (custom > today) onSnooze(custom);
          }}
        >
          <Input
            type="date"
            aria-label="Custom snooze date"
            min={addDaysISO(today, 1)}
            value={custom}
            onChange={(e) => setCustom(e.target.value)}
            onKeyDown={(e) => e.stopPropagation()}
            className="h-8"
          />
          <Button type="submit" size="sm" disabled={!custom || custom <= today}>
            Set
          </Button>
        </form>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
