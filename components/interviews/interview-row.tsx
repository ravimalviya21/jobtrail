"use client";

import { useState } from "react";
import Link from "next/link";
import { CalendarPlus, Clock, MoreHorizontal, Pencil, Trash2, Video } from "lucide-react";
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
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { LocalTime } from "@/components/shared/local-time";
import { InterviewFormDialog } from "@/components/interviews/interview-form-dialog";
import { OutcomeBadge } from "@/components/interviews/outcome-badge";
import { deleteInterview, setInterviewOutcome } from "@/lib/actions/interviews";
import {
  INTERVIEW_MODE_LABELS,
  INTERVIEW_OUTCOMES,
  OUTCOME_LABELS,
  ROUND_TYPE_LABELS,
  type InterviewMode,
  type InterviewOutcome,
  type RoundType,
} from "@/lib/constants";

export type InterviewRowData = {
  id: string;
  application_id: string;
  round_number: number;
  round_type: RoundType;
  scheduled_at: string | null;
  duration_mins: number | null;
  mode: InterviewMode | null;
  meeting_link: string | null;
  interviewer_names: string | null;
  outcome: InterviewOutcome;
  feedback: string | null;
  notes: string | null;
  application?: {
    id: string;
    role_title: string;
    company: { id: string; name: string } | null;
  } | null;
};

export function InterviewRow({
  round,
  showApplication = true,
}: {
  round: InterviewRowData;
  showApplication?: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const setOutcome = async (outcome: InterviewOutcome) => {
    const res = await setInterviewOutcome({ id: round.id, outcome });
    if (res.ok) toast.success(`Marked ${OUTCOME_LABELS[outcome].toLowerCase()}`);
    else toast.error(res.error);
  };

  return (
    <li className="flex flex-wrap items-start gap-x-4 gap-y-2 py-3">
      <div className="w-36 shrink-0 text-sm">
        {round.scheduled_at ? (
          <>
            <LocalTime iso={round.scheduled_at} variant="date" className="block font-medium" />
            <span className="inline-flex items-center gap-1 text-muted-foreground">
              <Clock className="size-3" aria-hidden />
              <LocalTime iso={round.scheduled_at} variant="time" />
              {round.duration_mins ? ` · ${round.duration_mins}m` : null}
            </span>
          </>
        ) : (
          <span className="text-muted-foreground">Not scheduled</span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="font-medium">
          Round {round.round_number}: {ROUND_TYPE_LABELS[round.round_type]}
          {round.mode ? (
            <span className="font-normal text-muted-foreground">
              {" "}
              · {INTERVIEW_MODE_LABELS[round.mode]}
            </span>
          ) : null}
        </p>
        {showApplication && round.application ? (
          <p className="truncate text-sm text-muted-foreground">
            {round.application.company ? (
              <Link
                href={`/app/companies/${round.application.company.id}`}
                className="hover:underline"
              >
                {round.application.company.name}
              </Link>
            ) : null}
            {" · "}
            <Link href={`/app/applications/${round.application.id}`} className="hover:underline">
              {round.application.role_title}
            </Link>
          </p>
        ) : null}
        {round.interviewer_names ? (
          <p className="text-sm text-muted-foreground">With {round.interviewer_names}</p>
        ) : null}
        {round.notes ? (
          <p className="mt-1 line-clamp-2 text-sm whitespace-pre-wrap">{round.notes}</p>
        ) : null}
        {round.feedback ? (
          <p className="mt-1 line-clamp-2 text-sm whitespace-pre-wrap text-muted-foreground">
            Feedback: {round.feedback}
          </p>
        ) : null}
      </div>
      <div className="flex items-center gap-1">
        <OutcomeBadge outcome={round.outcome} />
        {round.meeting_link && round.outcome === "pending" ? (
          <Button asChild variant="ghost" size="icon" className="size-8">
            <a href={round.meeting_link} target="_blank" rel="noreferrer" aria-label="Join meeting">
              <Video className="size-4" />
            </a>
          </Button>
        ) : null}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="size-8"
              aria-label={`Actions for round ${round.round_number}`}
            >
              <MoreHorizontal className="size-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuLabel>Set outcome</DropdownMenuLabel>
            {INTERVIEW_OUTCOMES.filter((o) => o !== round.outcome).map((o) => (
              <DropdownMenuItem key={o} onSelect={() => void setOutcome(o)}>
                {OUTCOME_LABELS[o]}
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            {round.scheduled_at ? (
              <DropdownMenuItem asChild>
                <a href={`/api/interviews/ics?id=${round.id}`} download>
                  <CalendarPlus className="size-4" aria-hidden /> Add to calendar (.ics)
                </a>
              </DropdownMenuItem>
            ) : null}
            <DropdownMenuItem onSelect={() => setEditing(true)}>
              <Pencil className="size-4" aria-hidden /> Edit
            </DropdownMenuItem>
            <DropdownMenuItem variant="destructive" onSelect={() => setConfirming(true)}>
              <Trash2 className="size-4" aria-hidden /> Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <InterviewFormDialog interview={round} open={editing} onOpenChange={setEditing} />
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={`Delete round ${round.round_number}?`}
        description="This interview round and its notes are removed."
        onConfirm={async () => {
          const res = await deleteInterview({ id: round.id });
          if (!res.ok) {
            toast.error(res.error);
            return false;
          }
          toast.success("Interview round deleted");
        }}
      />
    </li>
  );
}
