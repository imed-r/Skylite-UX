<script setup lang="ts">
import HomeLocationSearch from "~/components/home/homeLocationSearch.vue";

defineProps<{
  current?: string;
}>();

const emit = defineEmits<{
  (e: "close"): void;
  (e: "saved"): void;
}>();

const { dialogPanelClass, dialogBarClass } = useAppLayout();
const panelClass = computed(() => dialogPanelClass("w-[min(480px,calc(100vw-1rem))]"));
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
      aria-labelledby="location-dialog-title"
      @click.stop
      @keydown.esc="emit('close')"
    >
      <div
        class="shrink-0 flex items-center justify-between border-b border-default"
        :class="dialogBarClass"
      >
        <h3 id="location-dialog-title" class="text-base font-semibold leading-6">
          Where is this display?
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
      <div class="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
        <p class="text-sm text-muted">
          <template v-if="current">
            Now showing {{ current }}.
          </template>
          Your town and its approximate coordinates are sent to Open-Meteo to get the forecast. The clock follows the time zone there.
        </p>
        <HomeLocationSearch @saved="emit('saved')" />
      </div>
    </div>
  </div>
</template>
