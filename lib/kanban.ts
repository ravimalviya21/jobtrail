import { APPLICATION_STATUSES, type ApplicationStatus } from "@/lib/constants";

/** Card ids per status column, in display order. */
export type BoardColumns = Record<ApplicationStatus, string[]>;

export const COLUMN_PREFIX = "column:";
export const columnId = (status: ApplicationStatus) => `${COLUMN_PREFIX}${status}`;
export const isColumnId = (id: string) => id.startsWith(COLUMN_PREFIX);
export const statusFromColumnId = (id: string) =>
  id.slice(COLUMN_PREFIX.length) as ApplicationStatus;

export function groupIntoColumns(cards: { id: string; status: ApplicationStatus }[]): BoardColumns {
  const cols = Object.fromEntries(
    APPLICATION_STATUSES.map((s) => [s, [] as string[]]),
  ) as BoardColumns;
  for (const c of cards) cols[c.status].push(c.id);
  return cols;
}

export function findColumn(cols: BoardColumns, id: string): ApplicationStatus | undefined {
  if (isColumnId(id)) return statusFromColumnId(id);
  return APPLICATION_STATUSES.find((s) => cols[s].includes(id));
}

/**
 * Moves `activeId` so it sits where `overId` is: over a card → that card's
 * index in its column; over a column → end of that column. Returns a new
 * object (or the same one if nothing changed).
 */
export function moveCard(cols: BoardColumns, activeId: string, overId: string): BoardColumns {
  if (activeId === overId) return cols;
  const from = findColumn(cols, activeId);
  const to = findColumn(cols, overId);
  if (!from || !to) return cols;

  const fromItems = cols[from].filter((id) => id !== activeId);
  const target = from === to ? fromItems : [...cols[to]];
  let index = isColumnId(overId) ? target.length : target.indexOf(overId);
  if (index < 0) index = target.length;
  if (from === to) {
    const oldIndex = cols[from].indexOf(activeId);
    const overIndex = cols[from].indexOf(overId);
    // Dropping onto a card below the original slot inserts after it.
    if (!isColumnId(overId) && overIndex > oldIndex) index = overIndex;
  }
  const next = [...target.slice(0, index), activeId, ...target.slice(index)];
  if (from === to && next.every((id, i) => id === cols[from][i])) return cols;
  return { ...cols, [from]: from === to ? next : fromItems, [to]: next };
}

/** Did a drag actually change the card's column or its position within it? */
export function hasMoved(before: BoardColumns, after: BoardColumns, id: string) {
  const a = findColumn(before, id);
  const b = findColumn(after, id);
  if (!a || !b) return false;
  return a !== b || before[a].indexOf(id) !== after[b].indexOf(id);
}
