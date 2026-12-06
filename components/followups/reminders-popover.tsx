"use client";

import Link from "next/link";
import { Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { FollowupList, type FollowupRow } from "@/components/followups/followup-list";

/** Top-bar bell with the number of due follow-ups. */
export function RemindersPopover({ items }: { items: FollowupRow[] }) {
  const count = items.length;
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative"
          aria-label={
            count ? `Reminders: ${count} follow-up${count === 1 ? "" : "s"} due` : "Reminders"
          }
        >
          <Bell className="size-4" />
          {count > 0 ? (
            <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground tabular-nums">
              {count > 99 ? "99+" : count}
            </span>
          ) : null}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(26rem,calc(100vw-2rem))] p-3">
        <div className="mb-2 flex items-center justify-between">
          <p className="text-sm font-semibold">Follow-ups due</p>
          <Link href="/app#followups" className="text-xs text-muted-foreground hover:underline">
            Open dashboard
          </Link>
        </div>
        <FollowupList key={items.map((i) => i.id).join()} items={items} compact />
      </PopoverContent>
    </Popover>
  );
}
