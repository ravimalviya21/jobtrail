import type { Metadata } from "next";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ImportWizard } from "@/components/import/import-wizard";
import { PageHeader } from "@/components/shared/page-header";
import { EXPORT_TYPES } from "@/lib/csv/export-defs";

export const metadata: Metadata = { title: "Import & export" };

export default function ImportPage() {
  return (
    <>
      <PageHeader
        title="Import & export"
        description="Bring in applications or companies from a spreadsheet, or download your data as CSV."
      />
      <section aria-labelledby="export-heading" className="mb-8">
        <h2 id="export-heading" className="mb-2 text-sm font-medium">
          Export
        </h2>
        <div className="flex flex-wrap gap-2">
          {EXPORT_TYPES.map((t) => (
            <Button key={t} asChild variant="outline" size="sm">
              <a href={`/api/export?type=${t}`} download>
                <Download className="size-4" aria-hidden /> <span className="capitalize">{t}</span>
              </a>
            </Button>
          ))}
        </div>
      </section>
      <section aria-labelledby="import-heading">
        <h2 id="import-heading" className="mb-3 text-sm font-medium">
          Import
        </h2>
        <ImportWizard />
      </section>
    </>
  );
}
