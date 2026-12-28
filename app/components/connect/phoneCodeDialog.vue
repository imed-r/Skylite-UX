<script setup lang="ts">
import { renderSVG } from "uqr";

import { getWallStatus } from "~/lib/wallHelper";

const props = defineProps<{ title: string; path: string; note?: string }>();
const emit = defineEmits<{ (e: "close"): void }>();

const { dialogPanelClass, dialogBarClass } = useAppLayout();
const panelClass = computed(() => dialogPanelClass("w-[min(520px,calc(100vw-1rem))]"));

const isLoading = ref(true);
const network = ref<string | null>(null);
const link = ref<string | null>(null);
const code = computed(() => link.value && renderSVG(link.value, { border: 2 }));

onMounted(async () => {
  try {
    const { current, address } = await getWallStatus();
    network.value = current;
    link.value = address && `http://${address}:3000${props.path}`;
  }
  catch {
    link.value = null;
  }
  isLoading.value = false;
});
</script>

<template>
  <div
    class="fixed inset-0 z-[100] flex items-center justify-center bg-black/50"
    @click="emit('close')"
  >
    <div
      class="flex flex-col overflow-hidden bg-default text-base"
      :class="panelClass"
      role="dialog"
      aria-modal="true"
      aria-labelledby="phone-code-title"
      @click.stop
      @keydown.esc="emit('close')"
    >
      <div
        class="shrink-0 flex items-center justify-between border-b border-default"
        :class="dialogBarClass"
      >
        <h3 id="phone-code-title" class="text-base font-semibold leading-6">
          {{ title }}
        </h3>
        <UButton
          color="neutral"
          variant="ghost"
          icon="i-lucide-x"
          class="-my-1"
          aria-label="Close dialog"
          @click="emit('close')"
        />
      </div>
      <div class="flex flex-1 min-h-0 flex-col items-center gap-4 overflow-y-auto p-6 text-center">
        <p v-if="isLoading" class="text-muted">
          Getting the code...
        </p>
        <template v-else-if="code">
          <p class="text-lg text-highlighted">
            Point your phone's camera at this code and tap the link.
          </p>
          <!-- eslint-disable-next-line vue/no-v-html -->
          <div
            class="w-64 max-w-full overflow-hidden rounded-lg bg-white"
            aria-hidden="true"
            v-html="code"
          />
          <p class="text-muted">
            Your phone needs to be on
            {{ network ? `the WiFi called ${network}` : "the same WiFi as this display" }}.
            {{ note }}
          </p>
          <p class="text-sm text-dimmed">
            {{ link }}
          </p>
        </template>
        <p v-else class="text-lg text-highlighted">
          Connect this display to WiFi first, further down in Settings.
        </p>
      </div>
    </div>
  </div>
</template>
