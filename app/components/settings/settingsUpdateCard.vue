<script setup lang="ts">
import type { UpdateStatus } from "~/lib/wallHelper";

import { getUpdateStatus, isOnWall, useIsUpdateReady, useIsUpdating, WALL_HELPER } from "~/lib/wallHelper";

const POLL_MS = 3000;
const STEPS: Partial<Record<UpdateStatus["state"], string>> = {
  downloading: "Downloading the update. This can take several minutes.",
  installing: "Saving your data and installing the update...",
  restoring: "That didn't work. Putting the earlier version back...",
};

const { dialogPanelClass, dialogBarClass } = useAppLayout();
const panelClass = computed(() => dialogPanelClass("w-[min(520px,calc(100vw-1rem))]"));

const version = useRuntimeConfig().public.skyliteVersion;
const isWall = ref(false);
const isReady = ref(false);
const isChecking = ref(false);
const isOpen = ref(false);
const isUpdating = useIsUpdating();
const isUpdateReady = useIsUpdateReady();
const status = ref<UpdateStatus | null>(null);
const problem = ref("");
let timer: ReturnType<typeof setTimeout> | undefined;
let isGone = false;

const step = computed(() => STEPS[status.value?.state ?? "idle"] ?? "Starting the update...");
const notes = computed(() => status.value?.available?.notes.trim() ?? "");
const summary = computed(() => {
  if (!isWall.value)
    return "To install updates, open Settings on the wall display itself.";
  if (isUpdating.value)
    return "Installing the update...";
  if (!isReady.value)
    return "Looking for updates...";
  if (!status.value)
    return "Updates can't be installed from this screen right now.";
  if (status.value.available)
    return `Version ${status.value.available.version} is ready to install`;
  if (!status.value.isChecked)
    return "Couldn't look for updates. Check the internet connection and try again.";
  return "This is the newest version";
});

async function check(isFresh = false) {
  isChecking.value = true;
  try {
    status.value = await getUpdateStatus(isFresh);
    isUpdateReady.value = Boolean(status.value.available);
  }
  catch {
    status.value = null;
  }
  isChecking.value = false;
  isReady.value = true;
}

/** The helper restarts this screen at the end, so there is nothing to do here but show progress. */
async function follow() {
  try {
    status.value = await getUpdateStatus();
  }
  catch {
    // The helper itself restarts during an update
  }
  if (isGone)
    return;
  if (status.value && ["idle", "done", "failed"].includes(status.value.state)) {
    isUpdating.value = false;
    return;
  }
  isUpdating.value = true;
  timer = setTimeout(follow, POLL_MS);
}

async function install() {
  if (isUpdating.value)
    return;
  isOpen.value = false;
  problem.value = "";
  isUpdating.value = true;
  try {
    await $fetch(`${WALL_HELPER}/update`, { method: "POST", body: { confirm: "install" } });
    timer = setTimeout(follow, POLL_MS);
  }
  catch (error) {
    const { data } = error as { data?: { message?: string } };
    problem.value = data?.message ?? "The update could not be started. Please try again.";
    isUpdating.value = false;
  }
}

onMounted(async () => {
  isWall.value = isOnWall();
  if (!isWall.value)
    return;
  await check();
  if (status.value && status.value.state in STEPS)
    follow();
});
onBeforeUnmount(() => {
  isGone = true;
  clearTimeout(timer);
  isUpdating.value = false;
});
</script>

<template>
  <section class="min-w-0 bg-default rounded-lg shadow-sm border border-default p-4 sm:p-6">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="min-w-0 flex-1">
        <h2 class="text-lg font-semibold text-highlighted">
          Updates
        </h2>
        <p class="font-medium text-highlighted">
          You have version {{ version }}
        </p>
        <p class="text-sm" :class="status?.available ? 'font-medium text-highlighted' : 'text-muted'">
          {{ summary }}
        </p>
      </div>
      <template v-if="isWall && isReady && status && !isUpdating">
        <UButton
          v-if="status.available"
          size="lg"
          icon="i-lucide-download"
          @click="isOpen = true"
        >
          Update now
        </UButton>
        <UButton
          v-else
          color="neutral"
          variant="outline"
          icon="i-lucide-refresh-cw"
          :loading="isChecking"
          @click="check(true)"
        >
          Check again
        </UButton>
      </template>
    </div>
    <p
      v-if="problem || (status?.state === 'failed' && !isUpdating)"
      class="mt-3 text-error"
      role="alert"
    >
      {{ problem || status?.message }}
    </p>
    <p v-if="notes && !isUpdating" class="mt-3 whitespace-pre-line text-default">
      {{ notes }}
    </p>

    <div
      v-if="isOpen || isUpdating"
      class="fixed inset-0 z-[100] flex items-center justify-center bg-black/50"
      @click="isOpen = false"
    >
      <div
        class="flex flex-col overflow-hidden bg-default text-base"
        :class="panelClass"
        role="dialog"
        aria-modal="true"
        aria-labelledby="update-title"
        @click.stop
      >
        <div class="shrink-0 border-b border-default" :class="dialogBarClass">
          <h3 id="update-title" class="text-base font-semibold leading-6">
            {{ isUpdating ? "Updating" : "Install the update?" }}
          </h3>
        </div>
        <div
          v-if="isUpdating"
          class="flex items-center gap-4 p-6 text-lg text-highlighted"
          role="status"
        >
          <UIcon name="i-lucide-loader-2" class="size-8 shrink-0 animate-spin text-primary" />
          <div class="space-y-2">
            <p>{{ step }}</p>
            <p class="text-base text-muted">
              Please don't unplug the display. The screen restarts by itself at the end.
            </p>
          </div>
        </div>
        <template v-else>
          <div class="space-y-3 p-4">
            <p>This usually takes a few minutes. The display can't be used until it is done.</p>
            <p>Your lists, calendar and settings stay as they are. If the update doesn't work, the earlier version comes back by itself.</p>
          </div>
          <div class="shrink-0 flex justify-end gap-2 border-t border-default" :class="dialogBarClass">
            <UButton
              color="neutral"
              variant="outline"
              size="lg"
              @click="isOpen = false"
            >
              Not now
            </UButton>
            <UButton size="lg" @click="install">
              Update now
            </UButton>
          </div>
        </template>
      </div>
    </div>
  </section>
</template>
