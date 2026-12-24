<script setup lang="ts">
import { useCelebration } from "~/composables/useCelebration";
import { getChoreImage } from "~/lib/chores";

const PRAISE = ["Great job", "Way to go", "You did it", "Super work", "Hooray"];
const COLORS = ["#e4574c", "#f5b93c", "#4fae7b", "#3f9fd6", "#a56bd1", "#ef7fae"];
const GRAVITY = 900;

type Piece = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  spin: number;
  color: string;
  round: boolean;
  delay: number;
};

const { celebration } = useCelebration();
const canvas = ref<HTMLCanvasElement | null>(null);

const message = computed(() => {
  if (!celebration.value)
    return "";
  const { id, name, allDone } = celebration.value;
  return allDone ? `All done, ${name}!` : `${PRAISE[id % PRAISE.length]}, ${name}!`;
});
const picture = computed(() => {
  if (celebration.value?.allDone)
    return "/art/trophy.svg";
  return celebration.value?.chore ? getChoreImage(celebration.value.chore) : "/art/party.svg";
});

let frame = 0;
let timeout: ReturnType<typeof setTimeout> | undefined;

function createPieces(width: number, height: number, allDone: boolean): Piece[] {
  const bursts = allDone ? 4 : 1;
  const speed = Math.sqrt(width * height) * 0.9;
  return Array.from({ length: bursts * 90 }, (_, i) => {
    const burst = Math.floor(i / 90);
    const angle = Math.random() * Math.PI * 2;
    const power = speed * (0.25 + Math.random() * 0.75);
    return {
      x: width * (allDone ? 0.2 + 0.2 * burst : 0.5),
      y: height * (allDone && burst % 2 ? 0.3 : 0.45),
      vx: Math.cos(angle) * power,
      vy: Math.sin(angle) * power - speed * 0.35,
      size: Math.min(width, height) * (0.012 + Math.random() * 0.014),
      spin: (Math.random() - 0.5) * 14,
      color: COLORS[i % COLORS.length]!,
      round: i % 3 === 0,
      delay: burst * 0.55,
    };
  });
}

function animate(allDone: boolean, seconds: number) {
  const element = canvas.value;
  const context = element?.getContext("2d");
  if (!element || !context || window.matchMedia("(prefers-reduced-motion: reduce)").matches)
    return;
  element.width = window.innerWidth;
  element.height = window.innerHeight;
  const pieces = createPieces(element.width, element.height, allDone);
  const start = performance.now();

  const draw = (time: number) => {
    const elapsed = (time - start) / 1000;
    context.clearRect(0, 0, element.width, element.height);
    for (const piece of pieces) {
      const t = elapsed - piece.delay;
      if (t < 0)
        continue;
      const drag = (1 - Math.exp(-1.8 * t)) / 1.8;
      context.save();
      context.globalAlpha = Math.max(0, Math.min(1, (seconds - elapsed) * 1.5));
      context.translate(piece.x + piece.vx * drag, piece.y + piece.vy * drag + GRAVITY * 0.18 * t * t);
      context.rotate(piece.spin * t);
      context.fillStyle = piece.color;
      if (piece.round) {
        context.beginPath();
        context.arc(0, 0, piece.size / 2, 0, Math.PI * 2);
        context.fill();
      }
      else {
        context.fillRect(-piece.size / 2, -piece.size / 3, piece.size, piece.size * 0.66);
      }
      context.restore();
    }
    if (elapsed < seconds)
      frame = requestAnimationFrame(draw);
  };
  frame = requestAnimationFrame(draw);
}

function stop() {
  cancelAnimationFrame(frame);
  clearTimeout(timeout);
}

watch(() => celebration.value?.id, async (id) => {
  stop();
  if (!id || !celebration.value)
    return;
  const { allDone } = celebration.value;
  const seconds = allDone ? 5 : 2.8;
  await nextTick();
  animate(allDone, seconds);
  timeout = setTimeout(() => {
    celebration.value = null;
  }, seconds * 1000);
});

onBeforeUnmount(stop);
</script>

<template>
  <Transition name="party">
    <div
      v-if="celebration"
      class="party"
      role="status"
      @click="celebration = null"
    >
      <canvas
        ref="canvas"
        class="party-confetti"
        aria-hidden="true"
      />
      <div :key="celebration.id" class="party-card">
        <img
          :src="picture"
          alt=""
          class="party-picture"
        >
        <p class="party-message">
          {{ message }}
        </p>
        <span class="party-stars" aria-hidden="true">
          <img
            v-for="star in celebration.allDone ? 5 : 3"
            :key="star"
            src="/art/star.svg"
            alt=""
            :style="{ animationDelay: `${star * 0.14}s` }"
          >
        </span>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.party {
  position: fixed;
  inset: 0;
  z-index: 200;
  display: grid;
  place-items: center;
  background: rgb(0 0 0 / 0.35);
}

.party-confetti {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

.party-card {
  position: relative;
  max-width: 88vw;
  padding: 4vmin 6vmin;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2vmin;
  border-radius: 5vmin;
  background: var(--t-card);
  color: var(--t-ink);
  animation: party-pop 500ms cubic-bezier(0.2, 1.5, 0.4, 1);
}

.party-picture {
  width: 34vmin;
  height: 34vmin;
  animation: party-wiggle 700ms ease-in-out 300ms 2;
}

.party-message {
  font-family: var(--app-font-display);
  font-size: 7vmin;
  line-height: 1.1;
  text-align: center;
}

.party-stars {
  display: flex;
  gap: 1vmin;
}

.party-stars img {
  width: 9vmin;
  height: 9vmin;
  animation: party-pop 450ms cubic-bezier(0.2, 1.6, 0.4, 1) backwards;
}

.party-leave-active {
  transition: opacity 250ms;
}

.party-leave-to {
  opacity: 0;
}

@keyframes party-pop {
  from {
    transform: scale(0.2);
    opacity: 0;
  }
}

@keyframes party-wiggle {
  25% {
    transform: rotate(-9deg) scale(1.06);
  }

  75% {
    transform: rotate(9deg) scale(1.06);
  }
}

@media (prefers-reduced-motion: reduce) {
  .party-card,
  .party-picture,
  .party-stars img {
    animation: none;
  }
}
</style>
