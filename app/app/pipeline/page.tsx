import type { Metadata } from "next";
import { FilterBar } from "@/components/filters/filter-bar";
import { AddApplicationButton } from "@/components/applications/add-application-button";
import { KanbanBoard } from "@/components/pipeline/kanban-board";
import { PageHeader } from "@/components/shared/page-header";
import { parseFilters } from "@/lib/filters";
import { getPipeline } from "@/lib/queries/pipeline";
import { getSavedViews } from "@/lib/queries/saved-views";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Pipeline" };

export default async function PipelinePage({ searchParams }: PageProps<"/app/pipeline">) {
  const filters = parseFilters(await searchParams);
  const supabase = await createClient();
  const [cards, savedViews] = await Promise.all([
    getPipeline(supabase, filters),
    getSavedViews(supabase, "pipeline"),
  ]);
  // Remount the board whenever the server state changes so it never shows stale order.
  const signature = cards.map((c) => `${c.id}:${c.status}:${c.position}`).join("|");

  return (
    <>
      <PageHeader
        title="Pipeline"
        description="Drag cards between columns to update their status. Keyboard: focus a card, press Space, use the arrow keys, then Space to drop."
        actions={<AddApplicationButton label="Add" />}
      />
      <FilterBar page="pipeline" savedViews={savedViews} />
      <KanbanBoard key={signature} cards={cards} />
    </>
  );
}
