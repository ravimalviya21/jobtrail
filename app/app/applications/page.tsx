import type { Metadata } from "next";
import { ListChecks } from "lucide-react";
import { AddApplicationButton } from "@/components/applications/add-application-button";
import { ApplicationsTable } from "@/components/applications/applications-table";
import { FilterBar } from "@/components/filters/filter-bar";
import { EmptyState } from "@/components/shared/empty-state";
import { ExportButton } from "@/components/shared/export-button";
import { PageHeader } from "@/components/shared/page-header";
import { activeFilterCount, parseFilters } from "@/lib/filters";
import { getApplications } from "@/lib/queries/applications";
import { getSavedViews } from "@/lib/queries/saved-views";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Applications" };

export default async function ApplicationsPage({ searchParams }: PageProps<"/app/applications">) {
  const filters = parseFilters(await searchParams);
  const supabase = await createClient();
  const [applications, savedViews] = await Promise.all([
    getApplications(supabase, filters),
    getSavedViews(supabase, "applications"),
  ]);

  return (
    <>
      <PageHeader
        title="Applications"
        description="Every role you've saved or applied to."
        actions={
          <>
            <ExportButton type="applications" />
            <AddApplicationButton navigate />
          </>
        }
      />
      <FilterBar page="applications" savedViews={savedViews} />
      {applications.length === 0 ? (
        activeFilterCount(filters) > 0 ? (
          <EmptyState
            icon={ListChecks}
            title="No applications match these filters"
            description="Try removing a filter or two."
          />
        ) : (
          <EmptyState
            icon={ListChecks}
            title="No applications yet"
            description="Log a role you've applied to, or one you want to apply to soon."
            action={<AddApplicationButton navigate />}
          />
        )
      ) : (
        <ApplicationsTable data={applications} />
      )}
    </>
  );
}
