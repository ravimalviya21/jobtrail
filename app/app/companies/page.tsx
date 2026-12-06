import type { Metadata } from "next";
import { Building2 } from "lucide-react";
import { AddCompanyButton } from "@/components/companies/add-company-button";
import { CompaniesCards, CompaniesTable } from "@/components/companies/companies-list";
import { FilterBar } from "@/components/filters/filter-bar";
import { EmptyState } from "@/components/shared/empty-state";
import { ExportButton } from "@/components/shared/export-button";
import { PageHeader } from "@/components/shared/page-header";
import { ViewToggle } from "@/components/shared/view-toggle";
import { activeFilterCount, parseFilters } from "@/lib/filters";
import { getCompanies } from "@/lib/queries/companies";
import { getSavedViews } from "@/lib/queries/saved-views";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Companies" };

export default async function CompaniesPage({ searchParams }: PageProps<"/app/companies">) {
  const sp = await searchParams;
  const filters = parseFilters(sp);
  const view = sp.view === "cards" ? "cards" : "table";
  const supabase = await createClient();
  const [companies, savedViews] = await Promise.all([
    getCompanies(supabase, filters),
    getSavedViews(supabase, "companies"),
  ]);

  return (
    <>
      <PageHeader
        title="Companies"
        description="Your target list, with applications and the furthest stage reached at each."
        actions={
          <>
            <ViewToggle value={view} />
            <ExportButton type="companies" />
            <AddCompanyButton />
          </>
        }
      />
      <FilterBar
        page="companies"
        savedViews={savedViews}
        searchPlaceholder="Search company names…"
      />
      {companies.length === 0 ? (
        activeFilterCount(filters) > 0 ? (
          <EmptyState
            icon={Building2}
            title="No companies match these filters"
            description="Try removing a filter or two."
          />
        ) : (
          <EmptyState
            icon={Building2}
            title="No target companies yet"
            description="Add the companies you want to work at, then log applications against them."
            action={<AddCompanyButton />}
          />
        )
      ) : (
        <>
          <p className="mb-2 text-sm text-muted-foreground" aria-live="polite">
            {companies.length} compan{companies.length === 1 ? "y" : "ies"}
          </p>
          {view === "cards" ? (
            <CompaniesCards companies={companies} />
          ) : (
            <CompaniesTable companies={companies} />
          )}
        </>
      )}
    </>
  );
}
