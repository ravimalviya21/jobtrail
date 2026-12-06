import { ArrowRight } from "lucide-react";
import { LocalTime } from "@/components/shared/local-time";
import { StatusBadge } from "@/components/shared/status-badge";
import type { ApplicationStatus } from "@/lib/constants";
import { STATUS_COLORS } from "@/lib/constants";

export type HistoryEntry = {
  id: string;
  from_status: ApplicationStatus | null;
  to_status: ApplicationStatus;
  changed_at: string;
};

/** Vertical timeline of status changes, newest first. */
export function StatusTimeline({ entries }: { entries: HistoryEntry[] }) {
  if (entries.length === 0) {
    return <p className="text-sm text-muted-foreground">No status changes recorded yet.</p>;
  }
  return (
    <ol className="relative ml-2 border-l pl-6">
      {entries.map((e, i) => (
        <li key={e.id} className="relative pb-6 last:pb-0">
          <span
            className="absolute top-1 -left-[31px] size-3 rounded-full ring-4 ring-background"
            style={{ backgroundColor: STATUS_COLORS[e.to_status] }}
            aria-hidden
          />
          <div className="flex flex-wrap items-center gap-2 text-sm">
            {e.from_status ? (
              <>
                <StatusBadge status={e.from_status} />
                <ArrowRight className="size-3.5 text-muted-foreground" aria-label="to" />
              </>
            ) : (
              <span className="text-muted-foreground">Created as</span>
            )}
            <StatusBadge status={e.to_status} />
            {i === 0 ? <span className="text-xs text-muted-foreground">(current)</span> : null}
          </div>
          <LocalTime iso={e.changed_at} className="mt-1 block text-xs text-muted-foreground" />
        </li>
      ))}
    </ol>
  );
}
