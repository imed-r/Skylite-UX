<script setup lang="ts">
import SettingsPinPad from "~/components/settings/settingsPinPad.vue";
import { getErrorMessage } from "~/types/errors";

const emit = defineEmits<{ (e: "unlocked"): void }>();

const isBusy = ref(false);
const problem = ref("");
const isHelpOpen = ref(false);
const canForget = ref(false);

async function attempt(action: () => Promise<unknown>) {
  isBusy.value = true;
  problem.value = "";
  try {
    await action();
    emit("unlocked");
  }
  catch (error) {
    problem.value = getErrorMessage(error, "Something went wrong. Please try again.");
  }
  isBusy.value = false;
}

function check(pin: string) {
  return attempt(() => $fetch("/api/display/pin", { method: "POST", body: { pin } }));
}

async function openHelp() {
  isHelpOpen.value = true;
  const status = await $fetch<{ canForget: boolean }>("/api/display/pin").catch(() => null);
  canForget.value = Boolean(status?.canForget);
}

function remove() {
  return attempt(async () => {
    await $fetch("/api/display/pin", { method: "PUT", body: { pin: null, isForgotten: true } });
    await refreshNuxtData("settings-pin");
  });
}
</script>

<template>
  <div class="flex min-h-[calc(100dvh_-_2rem_-_var(--app-nav-offset))] flex-col items-center justify-center gap-6 p-6">
    <UIcon name="i-lucide-lock" class="size-10 text-primary" />
    <SettingsPinPad
      label="Enter the PIN to open Settings"
      :problem="problem"
      :disabled="isBusy"
      @entered="check"
    />
    <UButton
      v-if="!isHelpOpen"
      color="neutral"
      variant="ghost"
      @click="openHelp"
    >
      Forgot the PIN?
    </UButton>
    <div
      v-else
      class="max-w-sm space-y-3 text-center"
      role="status"
    >
      <template v-if="canForget">
        <p>The display was just started, so the PIN can be removed.</p>
        <UButton :loading="isBusy" @click="remove">
          Remove the PIN
        </UButton>
      </template>
      <p v-else>
        Unplug the display, plug it back in and come back here within 10 minutes. You can then remove the PIN.
      </p>
    </div>
  </div>
</template>
