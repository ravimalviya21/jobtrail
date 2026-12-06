import { PRIORITY_LABELS, type CompanyPriority } from "@/lib/constants";
import { cn } from "@/lib/utils";

const STYLES: Record<CompanyPriority, string> = {
  low: "text-muted-foreground border-border",
  medium: "border-border",
  high: "border-orange-300 text-orange-700 dark:border-orange-800 dark:text-orange-300",
  dream:
    "border-fuchsia-300 bg-fuchsia-50 text-fuchsia-700 dark:border-fuchsia-800 dark:bg-fuchsia-950 dark:text-fuchsia-300",
};

export function PriorityBadge({ priority }: { priority: CompanyPriority }) {
  return (
    <span
      className={cn(
        "inline-flex rounded-full border px-2 py-0.5 text-xs font-medium",
        STYLES[priority],
      )}
    >
      {PRIORITY_LABELS[priority]}
    </span>
  );
}
