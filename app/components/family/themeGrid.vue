<script setup lang="ts">
import { useAlertToast } from "~/composables/useAlertToast";
import { useDisplayTheme } from "~/composables/useDisplayTheme";
import { THEME_GROUPS, THEMES } from "~/lib/themes";

const emit = defineEmits<{ (e: "chosen"): void }>();

const { theme, setTheme } = useDisplayTheme();
const { showError } = useAlertToast();

async function choose(id: string) {
  emit("chosen");
  try {
    await setTheme(id);
  }
  catch {
    showError("Theme Not Saved", "The theme could not be changed. Please try again.");
  }
}
</script>

<template>
  <div class="flex flex-col gap-5">
    <section v-for="group in THEME_GROUPS" :key="group">
      <h3 class="mb-2 font-semibold text-highlighted">
        {{ group }}
      </h3>
      <div class="grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-3">
        <button
          v-for="item in THEMES.filter(option => option.group === group)"
          :key="item.id"
          type="button"
          class="theme-tile"
          :data-theme="item.id"
          :aria-pressed="item.id === theme"
          @click="choose(item.id)"
        >
          <span class="theme-tile-picture">
            <img
              :src="`/art/themes/${item.id}.svg`"
              alt=""
              width="64"
              height="64"
            >
          </span>
          <span class="theme-tile-label">
            {{ item.label }}
            <UIcon v-if="item.id === theme" name="i-lucide-check" />
          </span>
        </button>
      </div>
    </section>
  </div>
</template>

<style scoped>
.theme-tile {
  overflow: hidden;
  display: flex;
  flex-direction: column;
  border: 3px solid var(--t-line);
  border-radius: 16px;
  background: var(--t-card);
  color: var(--t-ink);
  cursor: pointer;
}

.theme-tile[aria-pressed="true"] {
  border-color: var(--t-accent);
}

.theme-tile:focus-visible {
  outline: 3px solid var(--t-ink);
  outline-offset: 2px;
}

.theme-tile-picture {
  position: relative;
  isolation: isolate;
  padding: 14px 0;
  display: grid;
  place-items: center;
  background: var(--t-bg);
}

.theme-tile-picture::before {
  content: "";
  position: absolute;
  inset: 0;
  z-index: -1;
  background: var(--t-motif);
  mask: var(--t-pattern) center / 120px;
}

.theme-tile-label {
  min-height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  font-weight: 600;
}
</style>
