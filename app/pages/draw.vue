<script setup lang="ts">
import { useElementSize, useEventListener } from "@vueuse/core";
import { consola } from "consola";

import type { DrawingContent, DrawingStroke, DrawingSummary, DrawingTool } from "~/types/family";

import DrawingToolIcon from "~/components/family/drawingToolIcon.vue";
import { useAlertToast } from "~/composables/useAlertToast";
import {
  DRAWING_COLORS,
  DRAWING_SIZES,
  DRAWING_TOOLS,
  drawStroke,
  fitDrawing,
  getStrokeWidth,
} from "~/lib/drawing";

const SAVE_DELAY_MS = 1200;
const THUMBNAIL_SIZE = 360;
const MIN_STEP = 1.5;

const { showError } = useAlertToast();

const tool = ref<DrawingTool>("marker");
const color = ref<string>("#2f7fd6");
const size = ref<number>(2.2);

const space = ref<HTMLElement | null>(null);
const paper = ref<HTMLCanvasElement | null>(null);
const overlay = ref<HTMLCanvasElement | null>(null);
const available = useElementSize(space);

const drawingId = ref<string | null>(null);
const page = ref({ width: 0, height: 0 });
const strokes = shallowRef<DrawingStroke[]>([]);
const saveState = ref<"idle" | "saving" | "saved" | "failed">("idle");
const isGalleryOpen = ref(false);
const deletingId = ref<string | null>(null);

const { data: gallery, refresh: refreshGallery } = useAsyncData(
  "drawings",
  () => $fetch<DrawingSummary[]>("/api/drawings"),
  { server: false, immediate: false, default: () => [] },
);

// One line per finger, so several children can draw at once.
const active = new Map<number, DrawingStroke>();
let frame = 0;
let hasChanges = false;
let saveTimer: ReturnType<typeof setTimeout> | undefined;
let saving: Promise<void> | null = null;

const fitted = computed(() =>
  page.value.width && available.width.value
    ? fitDrawing(page.value, { width: available.width.value, height: available.height.value })
    : null);

function prepare(canvas: HTMLCanvasElement | null) {
  const context = canvas?.getContext("2d");
  if (!canvas || !context || !fitted.value)
    return null;
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.clearRect(0, 0, canvas.width, canvas.height);
  const ratio = canvas.width / page.value.width;
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  return context;
}

function redraw() {
  const context = prepare(paper.value);
  if (context)
    strokes.value.forEach(stroke => drawStroke(context, stroke));
}

function resizeCanvases() {
  if (!fitted.value)
    return;
  const density = Math.min(2, window.devicePixelRatio || 1);
  for (const canvas of [paper.value, overlay.value]) {
    if (canvas) {
      canvas.width = Math.round(fitted.value.width * density);
      canvas.height = Math.round(fitted.value.height * density);
    }
  }
  redraw();
}

function drawActive() {
  frame = 0;
  const context = prepare(overlay.value);
  if (!context)
    return;
  for (const stroke of active.values()) {
    if (stroke.tool !== "eraser")
      drawStroke(context, stroke);
  }
}

function toPagePoint(event: PointerEvent) {
  const box = overlay.value!.getBoundingClientRect();
  const scale = page.value.width / box.width;
  return [
    Math.round((event.clientX - box.left) * scale * 10) / 10,
    Math.round((event.clientY - box.top) * scale * 10) / 10,
  ] as const;
}

function eraseLive(stroke: DrawingStroke) {
  const context = paper.value?.getContext("2d");
  if (context)
    drawStroke(context, { ...stroke, points: stroke.points.slice(-4) });
}

function handleDown(event: PointerEvent) {
  if (event.button !== 0 || !fitted.value)
    return;
  event.preventDefault();
  overlay.value?.setPointerCapture(event.pointerId);
  const stroke: DrawingStroke = {
    tool: tool.value,
    color: color.value,
    size: getStrokeWidth(tool.value, size.value),
    points: [...toPagePoint(event)],
  };
  active.set(event.pointerId, stroke);
  if (stroke.tool === "eraser")
    eraseLive(stroke);
  frame ||= requestAnimationFrame(drawActive);
}

function handleMove(event: PointerEvent) {
  const stroke = active.get(event.pointerId);
  if (!stroke)
    return;
  const samples = event.getCoalescedEvents?.() ?? [];
  for (const sample of samples.length ? samples : [event]) {
    const [x, y] = toPagePoint(sample);
    const { points } = stroke;
    if (Math.hypot(x - points.at(-2)!, y - points.at(-1)!) < MIN_STEP)
      continue;
    points.push(x, y);
    if (stroke.tool === "eraser")
      eraseLive(stroke);
  }
  frame ||= requestAnimationFrame(drawActive);
}

function handleUp(event: PointerEvent) {
  const stroke = active.get(event.pointerId);
  if (!stroke)
    return;
  active.delete(event.pointerId);
  strokes.value = [...strokes.value, stroke];
  const context = paper.value?.getContext("2d");
  if (context && stroke.tool !== "eraser")
    drawStroke(context, stroke);
  drawActive();
  scheduleSave();
}

function createThumbnail() {
  const canvas = document.createElement("canvas");
  const { scale, width, height } = fitDrawing(page.value, { width: THUMBNAIL_SIZE, height: THUMBNAIL_SIZE });
  canvas.width = Math.round(width);
  canvas.height = Math.round(height);
  const context = canvas.getContext("2d")!;
  context.scale(scale, scale);
  strokes.value.forEach(stroke => drawStroke(context, stroke));
  // The eraser cuts holes, so the white paper goes underneath at the end.
  context.globalCompositeOperation = "destination-over";
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, page.value.width, page.value.height);
  return canvas.toDataURL("image/jpeg", 0.75);
}

function scheduleSave() {
  hasChanges = true;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(save, SAVE_DELAY_MS);
}

async function saveChanges() {
  // A blank page that was never stored has nothing worth keeping.
  if (!drawingId.value && !strokes.value.length)
    hasChanges = false;
  while (hasChanges) {
    hasChanges = false;
    saveState.value = "saving";
    const body: DrawingContent = { ...page.value, strokes: strokes.value, thumbnail: createThumbnail() };
    try {
      const saved = drawingId.value
        ? await $fetch<{ id: string }>(`/api/drawings/${drawingId.value}`, { method: "PUT", body })
        : await $fetch<{ id: string }>("/api/drawings", { method: "POST", body });
      drawingId.value = saved.id;
      saveState.value = "saved";
    }
    catch (error) {
      consola.warn("Draw: Save failed:", error);
      hasChanges = true;
      saveState.value = "failed";
      return;
    }
  }
}

/** Saves run one at a time, so a slow first save cannot create the picture twice. */
async function save() {
  clearTimeout(saveTimer);
  saving ??= saveChanges().finally(() => {
    saving = null;
  });
  await saving;
  return !hasChanges;
}

function handleUndo() {
  if (!strokes.value.length)
    return;
  strokes.value = strokes.value.slice(0, -1);
  redraw();
  scheduleSave();
}

async function putAway() {
  if (await save())
    return true;
  showError("Picture Not Saved", "It stays open so nothing is lost. Please try again.");
  return false;
}

function startPage() {
  drawingId.value = null;
  strokes.value = [];
  saveState.value = "idle";
  page.value = { width: Math.round(available.width.value), height: Math.round(available.height.value) };
  redraw();
}

async function handleNewPage() {
  if (await putAway())
    startPage();
}

async function openGallery() {
  if (!await putAway())
    return;
  deletingId.value = null;
  isGalleryOpen.value = true;
  await refreshGallery();
}

async function openDrawing(id: string) {
  try {
    const drawing = await $fetch<DrawingContent>(`/api/drawings/${id}`);
    drawingId.value = id;
    page.value = { width: drawing.width, height: drawing.height };
    strokes.value = drawing.strokes;
    saveState.value = "saved";
    isGalleryOpen.value = false;
    await nextTick();
    resizeCanvases();
  }
  catch {
    showError("Picture Not Opened", "Please try again.");
  }
}

async function deleteDrawing(id: string) {
  try {
    await $fetch(`/api/drawings/${id}`, { method: "DELETE" });
    if (id === drawingId.value)
      startPage();
    await refreshGallery();
  }
  catch {
    showError("Picture Not Deleted", "Please try again.");
  }
  deletingId.value = null;
}

watch([available.width, available.height], ([width, height]) => {
  // An untouched page takes the screen's shape; a started one keeps its own.
  if (width && height && !strokes.value.length && !drawingId.value && !active.size)
    page.value = { width: Math.round(width), height: Math.round(height) };
});
watch(fitted, async () => {
  await nextTick();
  resizeCanvases();
});

useEventListener("pagehide", () => {
  if (hasChanges)
    void save();
});
onBeforeRouteLeave(async () => hasChanges || saving ? putAway() : true);
onBeforeUnmount(() => {
  clearTimeout(saveTimer);
  cancelAnimationFrame(frame);
});
</script>

<template>
  <div class="fam-page draw">
    <h1 class="sr-only">
      Draw
    </h1>
    <div ref="space" class="draw-space">
      <div
        v-if="fitted"
        class="draw-paper"
        :style="{ width: `${fitted.width}px`, height: `${fitted.height}px` }"
      >
        <canvas ref="paper" aria-hidden="true" />
        <canvas
          ref="overlay"
          role="img"
          aria-label="Drawing paper"
          @pointerdown="handleDown"
          @pointermove="handleMove"
          @pointerup="handleUp"
          @pointercancel="handleUp"
          @contextmenu.prevent
        />
      </div>
    </div>

    <div class="fam-box draw-tools">
      <div
        class="draw-group"
        role="group"
        aria-label="Tools"
      >
        <button
          v-for="item in DRAWING_TOOLS"
          :key="item.id"
          type="button"
          class="draw-tool"
          :aria-pressed="tool === item.id"
          @click="tool = item.id"
        >
          <DrawingToolIcon :tool="item.id" :color="color" />
          {{ item.label }}
        </button>
      </div>

      <div
        class="draw-colors"
        role="group"
        aria-label="Colors"
      >
        <button
          v-for="item in DRAWING_COLORS"
          :key="item.value"
          type="button"
          class="draw-color"
          :style="{ background: item.value }"
          :aria-label="item.label"
          :aria-pressed="color === item.value"
          @click="color = item.value; tool = tool === 'eraser' ? 'marker' : tool"
        />
      </div>

      <div
        class="draw-group draw-sizes"
        role="group"
        aria-label="Line size"
      >
        <button
          v-for="(item, i) in DRAWING_SIZES"
          :key="item.value"
          type="button"
          class="draw-size"
          :aria-label="item.label"
          :aria-pressed="size === item.value"
          @click="size = item.value"
        >
          <span :style="{ '--dot': [10, 20, 34][i], 'background': tool === 'eraser' ? '#f29bb2' : color }" />
        </button>
      </div>

      <div class="draw-group draw-actions">
        <button
          type="button"
          class="fam-button"
          :disabled="!strokes.length"
          @click="handleUndo"
        >
          <UIcon name="i-lucide-undo-2" />
          Undo
        </button>
        <button
          type="button"
          class="fam-button"
          :disabled="!strokes.length && !drawingId"
          @click="handleNewPage"
        >
          <UIcon name="i-lucide-file-plus" />
          New
        </button>
        <button
          type="button"
          class="fam-button"
          @click="openGallery"
        >
          <UIcon name="i-lucide-images" />
          Pictures
        </button>
      </div>
      <p class="draw-status" role="status">
        <template v-if="saveState === 'failed'">
          Not saved yet
        </template>
        <template v-else-if="saveState === 'saved'">
          Saved
        </template>
      </p>
    </div>

    <UModal
      v-model:open="isGalleryOpen"
      title="Our pictures"
      description="Tap a picture to keep drawing"
      :ui="{ content: 'max-w-4xl', overlay: 'z-[100]' }"
      class="z-[101]"
    >
      <template #body>
        <div v-if="gallery.length" class="grid grid-cols-[repeat(auto-fill,minmax(10rem,1fr))] gap-4">
          <div
            v-for="item in gallery"
            :key="item.id"
            class="flex flex-col gap-2"
          >
            <button
              type="button"
              class="draw-thumbnail"
              @click="openDrawing(item.id)"
            >
              <img :src="item.thumbnail" :alt="`Picture from ${new Date(item.updatedAt).toLocaleDateString()}`">
            </button>
            <div v-if="deletingId === item.id" class="flex gap-2">
              <UButton
                color="error"
                class="flex-1 justify-center"
                @click="deleteDrawing(item.id)"
              >
                Delete
              </UButton>
              <UButton
                color="neutral"
                variant="outline"
                class="flex-1 justify-center"
                @click="deletingId = null"
              >
                Keep
              </UButton>
            </div>
            <UButton
              v-else
              color="neutral"
              variant="ghost"
              size="sm"
              icon="i-lucide-trash-2"
              class="self-center"
              aria-label="Delete this picture"
              @click="deletingId = item.id"
            />
          </div>
        </div>
        <p v-else class="py-10 text-center text-muted">
          No pictures yet. Draw something and it is kept here.
        </p>
      </template>
    </UModal>
  </div>
</template>

<style scoped>
.draw {
  height: calc(100dvh - var(--app-nav-offset, 0px));
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
}

.draw-space {
  flex: 1;
  min-height: 0;
  display: grid;
  place-items: center;
  overflow: hidden;
}

.draw-paper {
  position: relative;
  overflow: hidden;
  border-radius: calc(14 * var(--s));
  background: #ffffff;
}

.draw-paper canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  touch-action: none;
  cursor: crosshair;
}

.draw-tools {
  position: relative;
  flex: none;
  padding: calc(12 * var(--s));
  display: grid;
  gap: calc(10 * var(--s));
}

.draw-group {
  display: flex;
  justify-content: center;
  gap: calc(8 * var(--s));
}

.draw-tool {
  flex: 1;
  min-width: 0;
  max-width: calc(120 * var(--s));
  padding: calc(6 * var(--s)) 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: calc(3 * var(--s));
  border: calc(3 * var(--s)) solid transparent;
  border-radius: calc(14 * var(--s));
  background: var(--t-tint);
  font-size: calc(14 * var(--s));
  font-weight: 600;
}

.draw-tool svg {
  height: calc(58 * var(--s));
}

.draw-tool[aria-pressed="true"],
.draw-size[aria-pressed="true"] {
  border-color: var(--t-ink);
  background: #ffffff;
  color: #1f2933;
}

.draw-colors {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, calc(52 * var(--s))));
  justify-content: center;
  gap: calc(8 * var(--s));
}

.draw-color {
  aspect-ratio: 1;
  border: calc(2 * var(--s)) solid #ffffff;
  border-radius: 50%;
}

.draw-color[aria-pressed="true"] {
  box-shadow: 0 0 0 calc(4 * var(--s)) var(--t-ink);
  transform: scale(1.06);
}

.draw-size {
  width: calc(64 * var(--s));
  height: calc(52 * var(--s));
  display: grid;
  place-items: center;
  border: calc(3 * var(--s)) solid transparent;
  border-radius: calc(14 * var(--s));
  background: var(--t-tint);
}

.draw-size span {
  width: calc(var(--dot) * var(--s));
  height: calc(var(--dot) * var(--s));
  border-radius: 50%;
}

.draw-status {
  position: absolute;
  right: calc(18 * var(--s));
  bottom: calc(24 * var(--s));
  color: var(--t-soft);
  font-size: calc(14 * var(--s));
  pointer-events: none;
}

.draw-thumbnail {
  overflow: hidden;
  aspect-ratio: 1;
  display: grid;
  place-items: center;
  border: 2px solid var(--t-line);
  border-radius: 12px;
  background: #ffffff;
  cursor: pointer;
}

.draw-thumbnail img {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

@media (max-width: 639px) {
  /* The phone menu bar floats over the page, so leave it room */
  .draw {
    padding-bottom: calc(var(--dock-height) + env(safe-area-inset-bottom) + 10px);
  }

  .draw-status {
    display: none;
  }

  .draw-colors {
    grid-template-columns: repeat(6, 44px);
  }

  .draw-tool svg {
    height: 40px;
  }

  .draw-actions .fam-button {
    padding: 0 12px;
  }
}

/* Wide screens: tools in a column beside the paper */
@media (orientation: landscape) and (min-width: 900px) {
  .draw {
    flex-direction: row-reverse;
  }

  .draw-tools {
    width: calc(270 * var(--s));
    align-content: center;
    gap: calc(18 * var(--s));
    overflow-y: auto;
  }

  .draw-group {
    flex-wrap: wrap;
  }

  .draw-tool {
    flex: 0 0 calc(76 * var(--s));
  }

  .draw-colors {
    grid-template-columns: repeat(4, minmax(0, calc(50 * var(--s))));
  }

  .draw-actions .fam-button {
    flex: 1 0 45%;
  }

  .draw-status {
    position: static;
    min-height: 1.3em;
    text-align: center;
  }
}
</style>
