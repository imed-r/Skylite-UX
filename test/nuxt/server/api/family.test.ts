import type { Timer } from "@prisma/client";

import { describe, expect, it } from "vitest";

import {
  applyTimerAction,
  parseChoreId,
  parseDrawing,
  parseTimerDuration,
  toFamilyTimer,
} from "../../../../server/utils/family";

const NOW = Date.parse("2026-12-22T18:00:00Z");
const MINUTE = 60_000;

function timer(fields: Partial<Timer>): Timer {
  return {
    id: "t",
    userId: "u",
    chore: null,
    durationMs: 5 * MINUTE,
    endsAt: new Date(NOW + 2 * MINUTE),
    remainingMs: null,
    createdAt: new Date(NOW),
    ...fields,
  };
}

describe("timers", () => {
  it("accepts one minute to three hours", () => {
    expect(parseTimerDuration(MINUTE)).toBe(MINUTE);
    expect(() => parseTimerDuration(1000)).toThrow();
    expect(() => parseTimerDuration(Number.NaN)).toThrow();
    expect(() => parseTimerDuration(181 * MINUTE)).toThrow();
  });

  it("keeps the time left across pause and resume", () => {
    const paused = applyTimerAction(timer({}), "pause", NOW);
    expect(paused).toEqual({ endsAt: null, remainingMs: 2 * MINUTE });
    const later = NOW + 30 * MINUTE;
    expect(toFamilyTimer(timer(paused!), later)).toMatchObject({ paused: true, remainingMs: 2 * MINUTE });
    expect(applyTimerAction(timer(paused!), "resume", later))
      .toEqual({ endsAt: new Date(later + 2 * MINUTE), remainingMs: null });
  });

  it("gives a full extra minute after time ran out", () => {
    const over = timer({ endsAt: new Date(NOW - 10 * MINUTE) });
    expect(applyTimerAction(over, "add-minute", NOW)).toMatchObject({ endsAt: new Date(NOW + MINUTE) });
    expect(applyTimerAction(over, "pause", NOW)).toBeNull();
    expect(() => applyTimerAction(over, "explode", NOW)).toThrow();
  });
});

describe("chore and drawing input", () => {
  const stroke = { tool: "pen", color: "#112233", size: 4, points: [1, 2, 3, 4] };
  const drawing = { width: 800, height: 600, strokes: [stroke], thumbnail: "data:image/jpeg;base64,AAAA" };

  it("only accepts known chores", () => {
    expect(parseChoreId("lunch-box")).toBe("lunch-box");
    expect(() => parseChoreId("homework")).toThrow();
  });

  it("accepts a drawing and rejects malformed ones", () => {
    expect(parseDrawing({ ...drawing, extra: 1 })).toEqual(drawing);
    expect(() => parseDrawing({ ...drawing, strokes: [{ ...stroke, tool: "laser" }] })).toThrow();
    expect(() => parseDrawing({ ...drawing, strokes: [{ ...stroke, points: [1] }] })).toThrow();
    expect(() => parseDrawing({ ...drawing, strokes: [{ ...stroke, color: "url(x)" }] })).toThrow();
    expect(() => parseDrawing({ ...drawing, thumbnail: "https://example.com/x.png" })).toThrow();
    expect(() => parseDrawing({ ...drawing, width: 0 })).toThrow();
  });
});
