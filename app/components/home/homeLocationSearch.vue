<script setup lang="ts">
import type { HomeLocation } from "~/types/home";

import { TIMEZONE_KEY } from "~/plugins/03.appInit";
import { getErrorMessage } from "~/types/errors";

const emit = defineEmits<{ (e: "saved", location: HomeLocation): void }>();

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
    emit("saved", location);
    await refreshNuxtData(["home-weather", TIMEZONE_KEY]);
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
  <div class="space-y-4">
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
</template>
