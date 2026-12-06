import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Downloads all of the user's rows of a type as CSV (not just the filtered view). */
export function ExportButton({
  type,
}: {
  type: "applications" | "companies" | "contacts" | "interviews";
}) {
  return (
    <Button asChild variant="outline" size="sm">
      <a href={`/api/export?type=${type}`} download title={`Download all ${type} as CSV`}>
        <Download className="size-4" aria-hidden /> Export CSV
      </a>
    </Button>
  );
}
