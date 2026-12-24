import type { DrawingStroke, DrawingTool } from "~/types/family";

export const DRAWING_COLORS = [
  { value: "#1f2933", label: "Black" },
  { value: "#7b4a2b", label: "Brown" },
  { value: "#d9372f", label: "Red" },
  { value: "#f07f1f", label: "Orange" },
  { value: "#f7c81e", label: "Yellow" },
  { value: "#3f9a48", label: "Green" },
  { value: "#17898c", label: "Teal" },
  { value: "#2f7fd6", label: "Blue" },
  { value: "#7146b8", label: "Purple" },
  { value: "#ec5fa1", label: "Pink" },
  { value: "#f3b48c", label: "Peach" },
  { value: "#8b95a1", label: "Gray" },
] as const;

export const DRAWING_SIZES = [
  { value: 1, label: "Small" },
  { value: 2.2, label: "Medium" },
  { value: 4.5, label: "Large" },
] as const;

export const DRAWING_TOOLS: readonly { id: DrawingTool; label: string }[] = [
  { id: "pen", label: "Pen" },
  { id: "brush", label: "Brush" },
  { id: "marker", label: "Marker" },
  { id: "highlighter", label: "Highlight" },
  { id: "eraser", label: "Eraser" },
];

const TOOL_WIDTH: Record<DrawingTool, number> = {
  pen: 4,
  brush: 13,
  marker: 11,
  highlighter: 20,
  eraser: 18,
};

/** Where each hair of the paint brush touches the paper, as a share of its radius. */
const BRISTLES = Array.from({ length: 16 }, (_, i) => {
  const angle = i * 2.399963;
  const radius = Math.sqrt((i + 0.5) / 16);
  return [Math.cos(angle) * radius, Math.sin(angle) * radius] as const;
});

export function getStrokeWidth(tool: DrawingTool, size: number) {
  return TOOL_WIDTH[tool] * size;
}

function tracePath(context: CanvasRenderingContext2D, points: readonly number[], dx: number, dy: number) {
  const last = points.length - 2;
  context.beginPath();
  context.moveTo(points[0]! + dx, points[1]! + dy);
  // Curving through the midpoints hides the corners between touch samples.
  for (let i = 2; i < last; i += 2) {
    context.quadraticCurveTo(
      points[i]! + dx,
      points[i + 1]! + dy,
      (points[i]! + points[i + 2]!) / 2 + dx,
      (points[i + 1]! + points[i + 3]!) / 2 + dy,
    );
  }
  // A tap has one point; the round cap turns this into a dot.
  context.lineTo(points[last]! + dx, points[last + 1]! + dy);
  context.stroke();
}

export function drawStroke(context: CanvasRenderingContext2D, { tool, color, size, points }: DrawingStroke) {
  if (points.length < 2)
    return;
  context.save();
  context.lineCap = tool === "highlighter" ? "butt" : "round";
  context.lineJoin = "round";
  context.strokeStyle = color;
  context.lineWidth = size;

  if (tool === "brush") {
    const radius = size / 2;
    context.lineWidth = Math.max(1, size / 5);
    context.globalAlpha = 0.42;
    for (const [x, y] of BRISTLES)
      tracePath(context, points, x * radius, y * radius);
  }
  else {
    if (tool === "highlighter") {
      context.globalAlpha = 0.45;
      context.globalCompositeOperation = "multiply";
      if (points.length === 2)
        context.lineCap = "round";
    }
    else if (tool === "eraser") {
      context.globalCompositeOperation = "destination-out";
    }
    tracePath(context, points, 0, 0);
  }
  context.restore();
}

/** Largest rectangle with the drawing's shape that fits in the given space. */
export function fitDrawing(
  drawing: { width: number; height: number },
  space: { width: number; height: number },
) {
  const scale = Math.min(space.width / drawing.width, space.height / drawing.height);
  return { scale, width: drawing.width * scale, height: drawing.height * scale };
}
