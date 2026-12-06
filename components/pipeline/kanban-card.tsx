"use client";

import Link from "next/link";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { CalendarClock, Clock, FileText, MapPin } from "lucide-react";
import { LocalTime } from "@/components/shared/local-time";
import { WORK_MODE_LABELS } from "@/lib/constants";
import { daysSince } from "@/lib/format";
import type { PipelineCard } from "@/lib/queries/pipeline";
import { cn } from "@/lib/utils";

export function KanbanCardView({
  card,
  dragging = false,
}: {
  card: PipelineCard;
  dragging?: boolean;
}) {
  const idle = daysSince(card.last_activity_at);
  return (
    <div
      className={cn(
        "grid gap-1.5 rounded-md border bg-card p-3 text-sm shadow-xs",
        dragging && "rotate-1 shadow-lg ring-2 ring-primary",
      )}
    >
      <div className="truncate text-xs font-medium tracking-wide text-muted-foreground uppercase">
        {card.company?.name ?? "Unknown company"}
      </div>
      <Link
        href={`/app/applications/${card.id}`}
        className="leading-snug font-medium hover:underline"
        onPointerDown={(e) => e.stopPropagation()}
      >
        {card.role_title}
      </Link>
      {card.location || card.work_mode ? (
        <div className="flex items-center gap-1 text-xs text-muted-foreground">
          <MapPin className="size-3 shrink-0" aria-hidden />
          <span className="truncate">
            {[card.location, card.work_mode ? WORK_MODE_LABELS[card.work_mode] : null]
              .filter(Boolean)
              .join(" · ")}
          </span>
        </div>
      ) : null}
      {card.resume ? (
        <div className="flex items-center gap-1 text-xs text-muted-foreground">
          <FileText className="size-3 shrink-0" aria-hidden />
          <span className="truncate">{card.resume.name}</span>
        </div>
      ) : null}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
        {card.next_interview_at ? (
          <span className="inline-flex items-center gap-1 font-medium text-violet-700 dark:text-violet-300">
            <CalendarClock className="size-3" aria-hidden />
            <LocalTime iso={card.next_interview_at} variant="datetime" />
          </span>
        ) : (
          <span />
        )}
        {idle !== null ? (
          <span
            className={cn(
              "inline-flex items-center gap-1 text-muted-foreground",
              idle >= 14 && "text-amber-600 dark:text-amber-400",
            )}
            title="Days since last activity"
          >
            <Clock className="size-3" aria-hidden /> {idle}d
          </span>
        ) : null}
      </div>
    </div>
  );
}

export function SortableKanbanCard({ card }: { card: PipelineCard }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: card.id,
  });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn(
        "cursor-grab touch-manipulation rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing",
        isDragging && "opacity-40",
      )}
      aria-label={`${card.company?.name ?? ""}: ${card.role_title}. Press space to pick up.`}
      {...attributes}
      {...listeners}
    >
      <KanbanCardView card={card} />
    </li>
  );
}
