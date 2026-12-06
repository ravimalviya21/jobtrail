import { describe, expect, it } from "vitest";
import { columnId, findColumn, groupIntoColumns, hasMoved, moveCard } from "@/lib/kanban";

const board = () =>
  groupIntoColumns([
    { id: "a", status: "applied" },
    { id: "b", status: "applied" },
    { id: "c", status: "applied" },
    { id: "d", status: "interviewing" },
  ]);

describe("kanban moveCard", () => {
  it("moves a card to another column at the hovered card's index", () => {
    const next = moveCard(board(), "b", "d");
    expect(next.applied).toEqual(["a", "c"]);
    expect(next.interviewing).toEqual(["b", "d"]);
  });

  it("appends when dropped on an empty column", () => {
    const next = moveCard(board(), "a", columnId("offer"));
    expect(next.offer).toEqual(["a"]);
    expect(next.applied).toEqual(["b", "c"]);
  });

  it("reorders within a column (down and up)", () => {
    expect(moveCard(board(), "a", "c").applied).toEqual(["b", "c", "a"]);
    expect(moveCard(board(), "c", "a").applied).toEqual(["c", "a", "b"]);
  });

  it("returns the same object when nothing changes", () => {
    const b = board();
    expect(moveCard(b, "a", "a")).toBe(b);
    expect(moveCard(b, "zzz", "a")).toBe(b);
  });

  it("detects whether a card moved", () => {
    const before = board();
    expect(hasMoved(before, moveCard(before, "a", "c"), "a")).toBe(true);
    expect(hasMoved(before, moveCard(before, "a", "d"), "a")).toBe(true);
    expect(hasMoved(before, before, "a")).toBe(false);
  });

  it("finds a card's column", () => {
    expect(findColumn(board(), "d")).toBe("interviewing");
    expect(findColumn(board(), columnId("ghosted"))).toBe("ghosted");
    expect(findColumn(board(), "nope")).toBeUndefined();
  });
});
