<script setup lang="ts">
import { getChoreImage } from "~/lib/chores";

defineProps<{
  chore: string;
  label: string;
  /** Finished, or picked when choosing */
  active: boolean;
}>();
</script>

<template>
  <button
    type="button"
    class="chore-tile"
    :class="{ 'is-active': active }"
    :aria-pressed="active"
  >
    <img
      :src="getChoreImage(chore)"
      alt=""
      draggable="false"
    >
    <span class="chore-label">{{ label }}</span>
    <span v-if="active" class="chore-check"><UIcon name="i-lucide-check" /></span>
  </button>
</template>

<style scoped>
/* --tile is the tile's width, set by whoever places it. */
.chore-tile {
  position: relative;
  width: 100%;
  padding: calc(var(--tile) * 0.08) calc(var(--tile) * 0.05);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: calc(var(--tile) * 0.05);
  border: calc(var(--tile) * 0.025) solid var(--t-line);
  border-radius: calc(var(--tile) * 0.14);
  background: var(--t-card);
  color: var(--t-ink);
  cursor: pointer;
  touch-action: manipulation;
  transition: transform 120ms;
}

.chore-tile:active {
  transform: scale(0.95);
}

.chore-tile img {
  width: 62%;
  aspect-ratio: 1;
}

.chore-label {
  font-size: calc(var(--tile) * 0.145);
  line-height: 1.1;
  font-weight: 600;
  white-space: nowrap;
}

.is-active {
  border-color: #3f8a55;
  background: color-mix(in oklab, #3f8a55 20%, var(--t-card));
}

.chore-check {
  position: absolute;
  top: calc(var(--tile) * 0.05);
  right: calc(var(--tile) * 0.05);
  width: calc(var(--tile) * 0.28);
  height: calc(var(--tile) * 0.28);
  display: grid;
  place-items: center;
  border-radius: 50%;
  background: #2f7a46;
  color: #ffffff;
  font-size: calc(var(--tile) * 0.19);
}
</style>
