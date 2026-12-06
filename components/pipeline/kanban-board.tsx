"use client";

import { useId, useMemo, useRef, useState } from "react";
import {
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useDroppable,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { ChevronDown, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { KanbanCardView, SortableKanbanCard } from "@/components/pipeline/kanban-card";
import { moveApplication } from "@/lib/actions/applications";
import {
  CLOSED_STATUSES,
  OPEN_STATUSES,
  STATUS_LABELS,
  STATUS_COLORS,
  type ApplicationStatus,
} from "@/lib/constants";
import {
  columnId,
  findColumn,
  groupIntoColumns,
  hasMoved,
  moveCard,
  type BoardColumns,
} from "@/lib/kanban";
import type { PipelineCard } from "@/lib/queries/pipeline";
import { cn } from "@/lib/utils";

function Column({
  status,
  ids,
  cardsById,
}: {
  status: ApplicationStatus;
  ids: string[];
  cardsById: Map<string, PipelineCard>;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: columnId(status) });
  const headingId = `col-${status}`;
  return (
    <section
      aria-labelledby={headingId}
      className={cn(
        "flex w-72 shrink-0 flex-col rounded-lg border bg-muted/50",
        isOver && "ring-2 ring-primary/50",
      )}
    >
      <header className="flex items-center justify-between px-3 py-2">
        <h2 id={headingId} className="flex items-center gap-2 text-sm font-semibold">
          <span
            className="size-2 rounded-full"
            style={{ backgroundColor: STATUS_COLORS[status] }}
            aria-hidden
          />
          {STATUS_LABELS[status]}
        </h2>
        <span
          className="text-xs text-muted-foreground tabular-nums"
          aria-label={`${ids.length} cards`}
        >
          {ids.length}
        </span>
      </header>
      <SortableContext id={columnId(status)} items={ids} strategy={verticalListSortingStrategy}>
        <ul ref={setNodeRef} className="flex min-h-24 flex-1 flex-col gap-2 p-2">
          {ids.map((id) => {
            const card = cardsById.get(id);
            return card ? <SortableKanbanCard key={id} card={card} /> : null;
          })}
          {ids.length === 0 ? (
            <li className="rounded-md border border-dashed p-4 text-center text-xs text-muted-foreground">
              Drop here
            </li>
          ) : null}
        </ul>
      </SortableContext>
    </section>
  );
}

/**
 * Kanban with optimistic drag and drop. The board updates immediately; the
 * server move runs in the background and the board rolls back on failure.
 */
export function KanbanBoard({ cards }: { cards: PipelineCard[] }) {
  const dndId = useId();
  const cardsById = useMemo(() => new Map(cards.map((c) => [c.id, c])), [cards]);
  const [columns, setColumns] = useState<BoardColumns>(() => groupIntoColumns(cards));
  const [activeId, setActiveId] = useState<string | null>(null);
  const [showClosed, setShowClosed] = useState(false);
  const snapshot = useRef<BoardColumns | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const label = (id: string | number) => {
    const c = cardsById.get(String(id));
    return c ? `${c.company?.name ?? ""} ${c.role_title}`.trim() : "card";
  };
  const columnLabel = (id: string | number | undefined) => {
    if (id === undefined) return "";
    const s = findColumn(columns, String(id));
    return s ? STATUS_LABELS[s] : "";
  };
  const announcements: Announcements = {
    onDragStart: ({ active }) => `Picked up ${label(active.id)}.`,
    onDragOver: ({ active, over }) =>
      over ? `${label(active.id)} is over ${columnLabel(over.id)}.` : undefined,
    onDragEnd: ({ active, over }) =>
      over
        ? `Dropped ${label(active.id)} in ${columnLabel(over.id)}.`
        : `Dropped ${label(active.id)}.`,
    onDragCancel: ({ active }) => `Cancelled. ${label(active.id)} returned to its column.`,
  };

  const onDragStart = ({ active }: DragStartEvent) => {
    snapshot.current = columns;
    setActiveId(String(active.id));
  };

  // Crossing into another column: move the card there as you hover.
  const onDragOver = ({ active, over }: DragOverEvent) => {
    if (!over) return;
    const from = findColumn(columns, String(active.id));
    const to = findColumn(columns, String(over.id));
    if (!from || !to || from === to) return;
    setColumns((c) => moveCard(c, String(active.id), String(over.id)));
  };

  const onDragEnd = async ({ active, over }: DragEndEvent) => {
    setActiveId(null);
    const before = snapshot.current;
    snapshot.current = null;
    if (!over || !before) {
      if (before) setColumns(before);
      return;
    }
    const id = String(active.id);
    const after = moveCard(columns, id, String(over.id));
    setColumns(after);
    if (!hasMoved(before, after, id)) return;

    const status = findColumn(after, id)!;
    const statusChanged = findColumn(before, id) !== status;
    const res = await moveApplication({ id, status, orderedIds: after[status] });
    if (!res.ok) {
      setColumns(before);
      toast.error(res.error || "Couldn't move the card. Changes were undone.");
    } else if (statusChanged) {
      toast.success(`Moved to ${STATUS_LABELS[status]}`);
    }
  };

  const onDragCancel = () => {
    setActiveId(null);
    if (snapshot.current) setColumns(snapshot.current);
    snapshot.current = null;
  };

  const visible = showClosed ? [...OPEN_STATUSES, ...CLOSED_STATUSES] : OPEN_STATUSES;
  const closedCount = CLOSED_STATUSES.reduce((n, s) => n + columns[s].length, 0);
  const active = activeId ? cardsById.get(activeId) : undefined;

  return (
    <div className="grid gap-3">
      <div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setShowClosed((v) => !v)}
          aria-expanded={showClosed}
        >
          {showClosed ? (
            <ChevronDown className="size-4" aria-hidden />
          ) : (
            <ChevronRight className="size-4" aria-hidden />
          )}
          Closed ({closedCount})
        </Button>
      </div>
      <DndContext
        id={dndId}
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={onDragStart}
        onDragOver={onDragOver}
        onDragEnd={onDragEnd}
        onDragCancel={onDragCancel}
        accessibility={{ announcements }}
      >
        <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-4 md:-mx-6 md:px-6">
          {visible.map((status) => (
            <Column key={status} status={status} ids={columns[status]} cardsById={cardsById} />
          ))}
        </div>
        <DragOverlay>{active ? <KanbanCardView card={active} dragging /> : null}</DragOverlay>
      </DndContext>
    </div>
  );
}
