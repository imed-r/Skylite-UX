<script setup lang="ts">
import type { HomeLocation } from "~/types/home";

import { getErrorMessage } from "~/types/errors";

defineProps<{
  current?: string;
}>();

const emit = defineEmits<{
  (e: "close"): void;
  (e: "saved"): void;
}>();

const { dialogPanelClass, dialogBarClass } = useAppLayout();
const panelClass = computed(() => dialogPanelClass("w-[min(480px,calc(100vw-1rem))]"));

const search = ref("");
const results = ref<HomeLocation[] | null>(null);
const isBusy = ref(false);
const error = ref<string | null>(null);

async function handleSearch() {
  if (search.value.trim().length < 2 || isBusy.value)
    return;
  isBusy.value = true;
  error.value = null;
  try {
    results.value = await $fetch<HomeLocation[]>("/api/home/locations", { query: { q: search.value } });
  }
  catch (err) {
    error.value = getErrorMessage(err, "Location search is unavailable. Please try again.");
  }
  finally {
    isBusy.value = false;
  }
}

async function handleSelect(location: HomeLocation) {
  isBusy.value = true;
  error.value = null;
  try {
    await $fetch("/api/home/location", { method: "PUT", body: location });
    emit("saved");
  }
  catch (err) {
    error.value = getErrorMessage(err, "The location could not be saved. Please try again.");
  }
  finally {
    isBusy.value = false;
  }
}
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
          Weather location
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
          Your town and its approximate coordinates are sent to Open-Meteo to get the forecast.
        </p>
        <form class="flex gap-2" @submit.prevent="handleSearch">
          <UInput
            v-model="search"
            autofocus
            class="flex-1"
            placeholder="Town or ZIP code"
            aria-label="Town or ZIP code"
          />
          <UButton
            type="submit"
            color="primary"
            :loading="isBusy"
          >
            Search
          </UButton>
        </form>
        <div
          v-if="error"
          role="alert"
          class="bg-error/10 text-error rounded-md px-3 py-2 text-sm"
        >
          {{ error }}
        </div>
        <ul v-if="results?.length" class="space-y-1">
          <li v-for="result in results" :key="`${result.latitude},${result.longitude}`">
            <UButton
              color="neutral"
              variant="ghost"
              block
              size="lg"
              class="justify-start text-left"
              icon="i-lucide-map-pin"
              :disabled="isBusy"
              @click="handleSelect(result)"
            >
              {{ result.name }}
            </UButton>
          </li>
        </ul>
        <p v-else-if="results" class="text-sm text-muted">
          No places found. Try a nearby town.
        </p>
      </div>
    </div>
  </div>
</template>
