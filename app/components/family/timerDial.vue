<script setup lang="ts">
import { formatCountdown } from "~/composables/useTimers";
import { getChoreImage } from "~/lib/chores";

const props = defineProps<{
  left: number;
  durationMs: number;
  chore: string | null;
  color: string;
  label: string;
}>();

const RADIUS = 38;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const dash = computed(() => `${CIRCUMFERENCE * Math.min(1, props.left / props.durationMs)} ${CIRCUMFERENCE}`);
</script>

<template>
  <!-- The colored ring shrinks to nothing, so it can be read without knowing numbers. -->
  <div
    class="dial"
    role="timer"
    :aria-label="`${label}, ${formatCountdown(left)} left`"
  >
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <circle
        class="dial-track"
        cx="50"
        cy="50"
        :r="RADIUS"
      />
      <circle
        cx="50"
        cy="50"
        :r="RADIUS"
        :stroke="color"
        :stroke-dasharray="dash"
        transform="rotate(-90 50 50)"
      />
    </svg>
    <img
      :src="chore ? getChoreImage(chore) : '/art/star.svg'"
      alt=""
      class="dial-picture"
    >
  </div>
</template>

<style scoped>
.dial {
  position: relative;
  aspect-ratio: 1;
}

.dial circle {
  fill: none;
  stroke-width: 18;
}

.dial .dial-track {
  stroke: var(--t-tint);
}

.dial-picture {
  position: absolute;
  inset: 0;
  width: 40%;
  height: 40%;
  margin: auto;
}
</style>
