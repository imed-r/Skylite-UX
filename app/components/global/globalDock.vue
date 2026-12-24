<script setup lang="ts">
import { useEventListener } from "@vueuse/core";

import GlobalNavItems from "~/components/global/globalNavItems.vue";

const route = useRoute();
const { isDockAutoHide, isDockHidden } = useAppLayout();

const SCROLL_THRESHOLD = 8;

let lastTarget: EventTarget | null = null;
let lastTop = 0;

useEventListener(
  "scroll",
  (event: Event) => {
    if (!isDockAutoHide.value)
      return;
    const target = event.target;
    const top
      = target instanceof HTMLElement ? target.scrollTop : window.scrollY;
    if (target !== lastTarget) {
      lastTarget = target;
      lastTop = top;
      return;
    }
    if (top <= 0) {
      lastTop = 0;
      isDockHidden.value = false;
      return;
    }
    const delta = top - lastTop;
    if (Math.abs(delta) < SCROLL_THRESHOLD)
      return;
    lastTop = top;
    isDockHidden.value = delta > 0;
  },
  { capture: true, passive: true },
);

watch(
  () => route.path,
  () => {
    isDockHidden.value = false;
  },
);
</script>

<template>
  <nav
    class="dock fixed inset-x-0 bottom-0 h-[calc(var(--dock-height)+env(safe-area-inset-bottom))] pb-[env(safe-area-inset-bottom)] bg-default border-t border-default flex items-stretch justify-center px-1 sm:px-2 z-50 transition-transform duration-300"
    :class="isDockHidden ? 'translate-y-full' : 'translate-y-0'"
    aria-label="Main navigation"
  >
    <GlobalNavItems />
  </nav>
  <button
    v-if="isDockHidden"
    type="button"
    class="fixed inset-x-0 bottom-0 h-6 z-50"
    aria-label="Show navigation"
    @click="isDockHidden = false"
  />
</template>

<style scoped>
.dock {
  --nav-size: var(--dock-height);
}

.dock > :deep(.nav-item) {
  flex: 1;
  max-width: calc(var(--dock-height) * 1.4);
  margin: 4px 1px;
}
</style>
