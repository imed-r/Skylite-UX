export type ChoreStatus = { userId: string; chore: string; done: boolean };

export type FamilyTimer = {
  id: string;
  userId: string;
  chore: string | null;
  durationMs: number;
  /** Time left when the server answered; negative once time is up. */
  remainingMs: number;
  paused: boolean;
};

export type DrawingTool = "pen" | "brush" | "marker" | "highlighter" | "eraser";

export type DrawingStroke = {
  tool: DrawingTool;
  color: string;
  size: number;
  /** x, y pairs in drawing coordinates. */
  points: number[];
};

export type DrawingSummary = { id: string; thumbnail: string; updatedAt: string };

export type DrawingContent = { width: number; height: number; strokes: DrawingStroke[]; thumbnail: string };
