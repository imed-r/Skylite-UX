import type { Timer } from "@prisma/client";

import type { DrawingContent, DrawingStroke, FamilyTimer } from "../../app/types/family";

import { getChore } from "../../app/lib/chores";

const DRAWING_TOOLS = new Set(["pen", "brush", "marker", "highlighter", "eraser"]);
const MAX_STROKES = 5000;
const MAX_POINTS = 400_000;
const MAX_THUMBNAIL_LENGTH = 300_000;
const MAX_CANVAS = 8000;
const MAX_TIMER_MS = 3 * 60 * 60 * 1000;
const MINUTE_MS = 60_000;

export const DISPLAY_THEME_KEY = "display-theme";
export const SETUP_DONE_KEY = "setup-done";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function badRequest(message: string): never {
  throw createError({ statusCode: 400, message });
}

export function parseUserId(value: unknown) {
  if (typeof value !== "string" || !value || value.length > 64)
    badRequest("A person is required");
  return value;
}

export function parseChoreId(value: unknown) {
  const chore = typeof value === "string" ? getChore(value) : undefined;
  if (!chore)
    badRequest("Unknown chore");
  return chore.id;
}

export function parseTimerDuration(value: unknown) {
  const durationMs = Number(value);
  if (!Number.isInteger(durationMs) || durationMs < MINUTE_MS || durationMs > MAX_TIMER_MS)
    badRequest("Timers can be from 1 minute to 3 hours");
  return durationMs;
}

export function toFamilyTimer(timer: Timer, now: number): FamilyTimer {
  return {
    id: timer.id,
    userId: timer.userId,
    chore: timer.chore,
    durationMs: timer.durationMs,
    remainingMs: timer.endsAt ? timer.endsAt.getTime() - now : timer.remainingMs ?? 0,
    paused: !timer.endsAt,
  };
}

/** Works out the stored fields after a button press, or null when nothing changes. */
export function applyTimerAction(timer: Timer, action: unknown, now: number) {
  const remaining = toFamilyTimer(timer, now).remainingMs;
  if (action === "pause")
    return timer.endsAt && remaining > 0 ? { endsAt: null, remainingMs: remaining } : null;
  if (action === "resume")
    return timer.endsAt ? null : { endsAt: new Date(now + remaining), remainingMs: null };
  if (action === "add-minute") {
    const extended = Math.min(MAX_TIMER_MS, Math.max(0, remaining) + MINUTE_MS);
    // The dial shows time left out of the total, so the total can never be the smaller one.
    const durationMs = Math.max(timer.durationMs, extended);
    return timer.endsAt
      ? { durationMs, endsAt: new Date(now + extended), remainingMs: null }
      : { durationMs, endsAt: null, remainingMs: extended };
  }
  return badRequest("Unknown timer action");
}

function parseStroke(value: unknown): DrawingStroke {
  if (!isRecord(value) || typeof value.tool !== "string" || !DRAWING_TOOLS.has(value.tool))
    badRequest("Unknown drawing tool");
  const { color, size, points } = value;
  if (typeof color !== "string" || !/^#[0-9a-f]{6}$/i.test(color))
    badRequest("Invalid drawing color");
  if (typeof size !== "number" || !(size > 0 && size <= 400))
    badRequest("Invalid drawing size");
  if (!Array.isArray(points) || points.length < 2 || points.length % 2
    || !points.every(point => Number.isFinite(point) && Math.abs(point) < MAX_CANVAS * 2)) {
    badRequest("Invalid drawing line");
  }
  return { tool: value.tool as DrawingStroke["tool"], color, size, points: points as number[] };
}

export function parseDrawing(value: unknown): DrawingContent {
  if (!isRecord(value))
    badRequest("A drawing is required");
  const { width, height, strokes, thumbnail } = value;
  for (const side of [width, height]) {
    if (!Number.isInteger(side) || (side as number) < 100 || (side as number) > MAX_CANVAS)
      badRequest("Invalid drawing size");
  }
  if (!Array.isArray(strokes) || strokes.length > MAX_STROKES)
    badRequest("This drawing is full. Start a new page to keep going.");
  if (typeof thumbnail !== "string" || thumbnail.length > MAX_THUMBNAIL_LENGTH
    || !/^data:image\/(?:png|webp|jpeg);base64,[\w+/=]+$/.test(thumbnail)) {
    badRequest("Invalid drawing preview");
  }
  const parsed = strokes.map(parseStroke);
  if (parsed.reduce((sum, stroke) => sum + stroke.points.length, 0) > MAX_POINTS)
    badRequest("This drawing is full. Start a new page to keep going.");
  return { width: width as number, height: height as number, strokes: parsed, thumbnail };
}
