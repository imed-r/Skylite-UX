<script setup lang="ts">
import { useElementSize, useEventListener, useIntervalFn } from "@vueuse/core";

import type { EditableField, KeyboardLayout } from "~/lib/keyboard";

import {
  deleteText,
  getEditableField,
  KEYBOARD_ROWS,
  needsKeyboard,
  pressEnter,
  shouldCapitalize,
  typeText,
  wantsNumbers,
} from "~/lib/keyboard";

const REPEAT_DELAY_MS = 450;
const REPEAT_MS = 70;
const DOUBLE_TAP_MS = 350;
const FIELD_MARGIN = 24;

const { preferences } = useClientPreferences();

const field = shallowRef<EditableField | null>(null);
const layout = ref<KeyboardLayout>("letters");
const shift = ref<"off" | "once" | "lock">("off");
const pressed = ref<string | null>(null);
const panel = ref<HTMLElement | null>(null);
const { height } = useElementSize(panel, undefined, { box: "border-box" });

let shiftedAt = 0;
let repeatTimer: ReturnType<typeof setTimeout> | undefined;
let moved: HTMLElement | null = null;

const rows = computed(() => KEYBOARD_ROWS[layout.value]);
const isMultiline = computed(() => field.value instanceof HTMLTextAreaElement);

function show(target: EventTarget | null) {
  const next = getEditableField(target);
  if (!next || !needsKeyboard(preferences.value?.keyboard ?? "auto", navigator.userAgent, navigator.maxTouchPoints))
    return;
  if (next !== field.value) {
    layout.value = wantsNumbers(next) ? "numbers" : "letters";
    shift.value = shouldCapitalize(next) ? "once" : "off";
  }
  field.value = next;
}

function stopRepeating() {
  clearTimeout(repeatTimer);
  pressed.value = null;
}

function hide() {
  stopRepeating();
  field.value = null;
}

function hideWhenLeft() {
  if (field.value && document.activeElement !== field.value)
    hide();
}

function updateShift() {
  if (field.value && shift.value !== "lock")
    shift.value = shouldCapitalize(field.value) ? "once" : "off";
}

function handleCharacter(key: string) {
  if (!field.value)
    return;
  typeText(field.value, shift.value === "off" ? key : key.toUpperCase());
  updateShift();
}

function handleShift() {
  const isDouble = Date.now() - shiftedAt < DOUBLE_TAP_MS;
  shiftedAt = Date.now();
  if (isDouble)
    shift.value = "lock";
  else
    shift.value = shift.value === "off" ? "once" : "off";
}

function repeatDelete(delay: number) {
  if (!field.value)
    return;
  deleteText(field.value);
  updateShift();
  repeatTimer = setTimeout(repeatDelete, delay, REPEAT_MS);
}

function handleEnter() {
  if (field.value)
    pressEnter(field.value);
  updateShift();
}

function press(key: string, action: () => void) {
  stopRepeating();
  pressed.value = key;
  action();
}

/** Moves the page or dialog just enough that the field sits above the keys. */
function settlePage() {
  if (moved)
    moved.style.marginBlock = "";
  moved = null;
  document.body.style.paddingBottom = field.value ? `${height.value}px` : "";
  if (!field.value || !height.value)
    return;

  const limit = window.innerHeight - height.value - FIELD_MARGIN;
  field.value.scrollIntoView({ block: "nearest" });
  const hidden = field.value.getBoundingClientRect().bottom - limit;
  if (hidden <= 0)
    return;
  let box: HTMLElement | null = field.value.parentElement;
  while (box && getComputedStyle(box).position !== "fixed")
    box = box.parentElement;
  if (box) {
    // Margins, because dialogs and menus already use transforms to place themselves
    box.style.marginBlock = `${-hidden}px ${hidden}px`;
    moved = box;
  }
  else {
    window.scrollBy({ top: hidden });
  }
}

watch([field, height], settlePage, { flush: "post" });

if (import.meta.client) {
  useEventListener(document, "focusin", event => show(event.target));
  // Brings the keys back when they were put away while the field kept its focus
  useEventListener(document, "click", event => show(event.target));
  useEventListener(document, "focusout", () => setTimeout(hideWhenLeft));
  useEventListener(window, "keydown", (event) => {
    // Somebody is typing on a real keyboard
    if (event.isTrusted)
      hide();
  });
  useEventListener(window, ["pointerup", "pointercancel"], stopRepeating);
  // A closing dialog takes its field away without saying so
  useIntervalFn(hideWhenLeft, 400);
}

onBeforeUnmount(() => {
  hide();
  settlePage();
});
</script>

<template>
  <Teleport to="body">
    <Transition name="keyboard">
      <!-- Stopping these events keeps the cursor in the field and any dialog open -->
      <div
        v-if="field"
        ref="panel"
        class="keyboard"
        :class="{ 'is-numbers': layout === 'numbers' }"
        role="group"
        aria-label="On-screen keyboard"
        @pointerdown.stop
        @mousedown.stop.prevent
        @click.stop
        @contextmenu.prevent
      >
        <div class="keyboard-keys">
          <div
            v-for="(row, index) in rows"
            :key="index"
            class="keyboard-row"
          >
            <button
              v-if="index === 3 && layout !== 'numbers'"
              type="button"
              tabindex="-1"
              class="key key-wide key-tool"
              :class="{ 'is-on': shift !== 'off' && layout === 'letters' }"
              :disabled="layout === 'symbols'"
              :aria-label="shift === 'lock' ? 'Caps lock on' : 'Shift'"
              :aria-pressed="shift !== 'off'"
              @pointerdown="press('shift', handleShift)"
            >
              <UIcon :name="shift === 'lock' ? 'i-lucide-arrow-big-up-dash' : 'i-lucide-arrow-big-up'" />
            </button>
            <button
              v-for="key in row"
              :key="key"
              type="button"
              tabindex="-1"
              class="key"
              :class="{ 'is-pressed': pressed === key }"
              @pointerdown="press(key, () => handleCharacter(key))"
            >
              {{ shift === "off" ? key : key.toUpperCase() }}
            </button>
            <button
              v-if="index === 3"
              type="button"
              tabindex="-1"
              class="key key-wide key-tool"
              :class="{ 'is-pressed': pressed === 'delete' }"
              aria-label="Delete"
              @pointerdown="press('delete', () => repeatDelete(REPEAT_DELAY_MS))"
            >
              <UIcon name="i-lucide-delete" />
            </button>
          </div>
          <div class="keyboard-row">
            <button
              type="button"
              tabindex="-1"
              class="key key-wide key-tool"
              @pointerdown="press('layout', () => (layout = layout === 'letters' ? 'symbols' : 'letters'))"
            >
              {{ layout === "letters" ? "#+=" : "ABC" }}
            </button>
            <template v-if="layout !== 'numbers'">
              <button
                type="button"
                tabindex="-1"
                class="key"
                :class="{ 'is-pressed': pressed === ',' }"
                @pointerdown="press(',', () => handleCharacter(','))"
              >
                ,
              </button>
              <button
                type="button"
                tabindex="-1"
                class="key key-space"
                :class="{ 'is-pressed': pressed === ' ' }"
                aria-label="Space"
                @pointerdown="press(' ', () => handleCharacter(' '))"
              />
              <button
                type="button"
                tabindex="-1"
                class="key"
                :class="{ 'is-pressed': pressed === '.' }"
                @pointerdown="press('.', () => handleCharacter('.'))"
              >
                .
              </button>
            </template>
            <button
              type="button"
              tabindex="-1"
              class="key key-wide key-enter"
              :aria-label="isMultiline ? 'New line' : 'Enter'"
              @click="handleEnter"
            >
              <UIcon :name="isMultiline ? 'i-lucide-corner-down-left' : 'i-lucide-check'" />
            </button>
            <button
              type="button"
              tabindex="-1"
              class="key key-wide key-tool"
              aria-label="Hide keyboard"
              @click="hide"
            >
              <UIcon name="i-lucide-keyboard-off" />
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.keyboard {
  position: fixed;
  inset: auto 0 0;
  z-index: 1000;
  padding: 12px 12px calc(12px + env(safe-area-inset-bottom));
  background: color-mix(in oklab, var(--t-bg) 55%, var(--t-card));
  box-shadow: 0 -4px 24px rgb(0 0 0 / 0.3);
  /* An open dialog switches off taps for everything outside it */
  pointer-events: auto;
  touch-action: none;
  user-select: none;
}

.keyboard-keys {
  --key: clamp(40px, 6.6vh, 76px);
  max-width: 1200px;
  margin-inline: auto;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.is-numbers .keyboard-keys {
  max-width: 520px;
}

.keyboard-row {
  display: flex;
  justify-content: center;
  gap: 8px;
}

.key {
  flex: 1 1 0;
  min-width: 0;
  height: var(--key);
  max-width: 114px;
  display: grid;
  place-items: center;
  border-radius: 12px;
  background: var(--t-card);
  color: var(--t-ink);
  box-shadow: 0 2px 0 rgb(0 0 0 / 0.22);
  font-size: calc(var(--key) * 0.42);
  font-weight: 500;
  line-height: 1;
  cursor: pointer;
}

.is-numbers .key {
  max-width: none;
}

.key-wide {
  flex-grow: 1.6;
  max-width: 180px;
}

.key-space {
  flex-grow: 6;
  max-width: none;
}

.key-tool {
  background: var(--t-tint);
}

.key-enter,
.key.is-on {
  background: var(--t-accent);
  color: var(--t-on-accent);
}

.key:disabled {
  opacity: 0.4;
}

.key.is-pressed,
.key:active {
  translate: 0 2px;
  box-shadow: none;
  background: var(--t-line);
  color: var(--t-ink);
}

.keyboard-enter-active,
.keyboard-leave-active {
  transition: translate 0.18s ease-out;
}

.keyboard-enter-from,
.keyboard-leave-to {
  translate: 0 100%;
}

@media (prefers-reduced-motion: reduce) {
  .keyboard-enter-active,
  .keyboard-leave-active {
    transition: none;
  }
}
</style>
