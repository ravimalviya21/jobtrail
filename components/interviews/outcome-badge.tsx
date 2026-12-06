import { Badge } from "@/components/ui/badge";
import { OUTCOME_LABELS, type InterviewOutcome } from "@/lib/constants";
import { cn } from "@/lib/utils";

const STYLES: Record<InterviewOutcome, string> = {
  pending: "bg-amber-100 text-amber-900 dark:bg-amber-500/15 dark:text-amber-300",
  passed: "bg-emerald-100 text-emerald-900 dark:bg-emerald-500/15 dark:text-emerald-300",
  failed: "bg-rose-100 text-rose-900 dark:bg-rose-500/15 dark:text-rose-300",
  cancelled: "bg-muted text-muted-foreground",
};

export function OutcomeBadge({
  outcome,
  className,
}: {
  outcome: InterviewOutcome;
  className?: string;
}) {
  return (
    <Badge variant="secondary" className={cn("border-transparent", STYLES[outcome], className)}>
      {OUTCOME_LABELS[outcome]}
    </Badge>
  );
}
