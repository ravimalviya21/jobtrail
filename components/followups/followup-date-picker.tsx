"use client";

import { useState, useTransition } from "react";
import { Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { setNextFollowup } from "@/lib/actions/applications";
import { formatDateOnly } from "@/lib/format";

/** Inline "Next follow-up" date picker; saves on change. */
export function FollowupDatePicker({ id, value }: { id: string; value: string | null }) {
  const [date, setDate] = useState(value ?? "");
  const [pending, startTransition] = useTransition();

  const save = (next: string) => {
    const prev = date;
    setDate(next);
    startTransition(async () => {
      const res = await setNextFollowup({ id, next_followup_on: next || null });
      if (res.ok)
        toast.success(next ? `Follow-up set for ${formatDateOnly(next)}` : "Follow-up cleared");
      else {
        setDate(prev);
        toast.error(res.error);
      }
    });
  };

  return (
    <div className="flex items-center gap-1">
      <Input
        type="date"
        aria-label="Next follow-up date"
        value={date}
        onChange={(e) => save(e.target.value)}
        className="h-8 w-40"
        disabled={pending}
      />
      {date ? (
        <Button
          variant="ghost"
          size="icon"
          className="size-8"
          aria-label="Clear follow-up date"
          onClick={() => save("")}
          disabled={pending}
        >
          <X className="size-4" />
        </Button>
      ) : null}
      {pending ? (
        <Loader2 className="size-4 animate-spin text-muted-foreground" aria-label="Saving" />
      ) : null}
    </div>
  );
}
