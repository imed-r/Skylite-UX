<script setup lang="ts">
import { isOnWall, WALL_HELPER } from "~/lib/wallHelper";

const { dialogPanelClass, dialogBarClass } = useAppLayout();
const panelClass = computed(() => dialogPanelClass("w-[min(520px,calc(100vw-1rem))]"));

const isWall = ref(false);
const isOpen = ref(false);
const isSure = ref(false);
const forgetWifi = ref(true);
const isErasing = ref(false);
const problem = ref("");

function open() {
  isSure.value = false;
  forgetWifi.value = true;
  problem.value = "";
  isOpen.value = true;
}

function close() {
  if (!isErasing.value)
    isOpen.value = false;
}

async function erase() {
  if (!isSure.value || isErasing.value)
    return;
  isErasing.value = true;
  problem.value = "";
  try {
    // The helper restarts this screen when it is done, so success needs no answer here.
    await $fetch(`${WALL_HELPER}/reset`, { method: "POST", body: { confirm: "erase", forgetWifi: forgetWifi.value } });
  }
  catch (error) {
    const { data } = error as { data?: { message?: string } };
    problem.value = data?.message ?? "The reset could not be started. Nothing was erased.";
    isErasing.value = false;
  }
}

onMounted(() => {
  isWall.value = isOnWall();
});
</script>

<template>
  <section class="min-w-0 bg-default rounded-lg shadow-sm border border-default p-4 sm:p-6">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="min-w-0">
        <h2 class="text-lg font-semibold text-highlighted">
          Factory reset
        </h2>
        <p class="text-sm text-muted">
          {{ isWall
            ? "Erases everything, ready for a new family"
            : "To erase everything, open Settings on the wall display itself." }}
        </p>
      </div>
      <UButton
        v-if="isWall"
        color="error"
        variant="outline"
        icon="i-lucide-rotate-ccw"
        @click="open"
      >
        Factory reset
      </UButton>
    </div>

    <div
      v-if="isOpen"
      class="fixed inset-0 z-[100] flex items-center justify-center bg-black/50"
      @click="close"
    >
      <div
        class="flex flex-col overflow-hidden bg-default text-base"
        :class="panelClass"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="reset-title"
        @click.stop
        @keydown.esc="close"
      >
        <div class="shrink-0 border-b border-default" :class="dialogBarClass">
          <h3 id="reset-title" class="text-base font-semibold leading-6">
            {{ isErasing ? "Erasing everything" : "Erase everything?" }}
          </h3>
        </div>
        <p
          v-if="isErasing"
          class="p-6 text-lg text-highlighted"
          role="status"
        >
          This takes about a minute. The screen will go dark and then start fresh. Please don't unplug it.
        </p>
        <div v-else class="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
          <p>This can't be undone. It removes:</p>
          <ul class="list-disc space-y-1 pl-5">
            <li>family members, chores, tasks, shopping, dinners and drawings</li>
            <li>events added on this display</li>
            <li>the Google Calendar and Todoist connections</li>
            <li>all settings, and the backups kept on this display</li>
          </ul>
          <p>Your Google calendars and Todoist lists themselves are not touched.</p>
          <USwitch
            v-model="forgetWifi"
            size="lg"
            label="Forget the WiFi too"
            description="Turn on when giving this display to someone else"
          />
          <UCheckbox
            v-model="isSure"
            size="lg"
            label="Yes, erase everything"
          />
          <p
            v-if="problem"
            class="text-error"
            role="alert"
          >
            {{ problem }}
          </p>
        </div>
        <div
          v-if="!isErasing"
          class="shrink-0 flex justify-end gap-2 border-t border-default"
          :class="dialogBarClass"
        >
          <UButton
            color="neutral"
            variant="outline"
            @click="close"
          >
            Cancel
          </UButton>
          <UButton
            color="error"
            :disabled="!isSure"
            @click="erase"
          >
            Erase everything
          </UButton>
        </div>
      </div>
    </div>
  </section>
</template>
