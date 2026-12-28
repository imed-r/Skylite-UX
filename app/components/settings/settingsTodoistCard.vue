<script setup lang="ts">
import { useIntervalFn } from "@vueuse/core";

import PhoneCodeDialog from "~/components/connect/phoneCodeDialog.vue";
import { useAlertToast } from "~/composables/useAlertToast";
import { formatAppInstant } from "~/lib/appTimezone";
import { isOnWall } from "~/lib/wallHelper";

type TodoistStatus = { connected: boolean; lastSyncedAt: string | null; error: string | null };

const { showError, showSuccess } = useAlertToast();
const { data: status, refresh } = useAsyncData(
  "todoist-status",
  () => $fetch<TodoistStatus>("/api/todoist"),
);
useLiveRefresh(["todoist-status"]);

const isBusy = ref(false);
const isConfirming = ref(false);

const lastSynced = computed(() => status.value?.lastSyncedAt
  ? formatAppInstant(new Date(status.value.lastSyncedAt), {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    })
  : null);

const isCodeOpen = ref(false);
const isWorking = computed(() => Boolean(status.value?.connected && !status.value.error));

function connect() {
  if (isOnWall())
    isCodeOpen.value = true;
  else
    navigateTo("/connect/todoist");
}

// The phone does the work; notice here as soon as it is finished.
useIntervalFn(() => {
  if (isCodeOpen.value)
    refresh();
}, 3000);
watch(isWorking, async (isNowWorking) => {
  if (!isNowWorking || !isCodeOpen.value)
    return;
  isCodeOpen.value = false;
  showSuccess("Todoist", "Connected. Tasks and Shopping now stay in sync.");
  await refreshNuxtData(["todos", "shopping-items"]);
});

async function disconnect() {
  if (isBusy.value)
    return;
  isBusy.value = true;
  try {
    status.value = await $fetch<TodoistStatus>("/api/todoist", { method: "DELETE" });
    isConfirming.value = false;
    showSuccess("Todoist", "Disconnected. Your lists were left as they are.");
  }
  catch {
    showError("Todoist", "Something went wrong. Please try again.");
  }
  isBusy.value = false;
}
</script>

<template>
  <section class="min-w-0 bg-default rounded-lg shadow-sm border border-default p-4 sm:p-6">
    <h2 class="text-lg font-semibold text-highlighted">
      Todoist
    </h2>
    <p class="mt-1 text-sm text-muted">
      Keeps Tasks and Shopping in sync with the Todoist app on your phones, both ways.
    </p>

    <div v-if="status?.connected" class="mt-4 flex flex-wrap items-center justify-between gap-3">
      <div role="status">
        <p v-if="status.error" class="text-error">
          {{ status.error }}
        </p>
        <p v-else class="font-medium text-highlighted">
          Connected
        </p>
        <p v-if="lastSynced" class="text-sm text-muted">
          Last synced {{ lastSynced }}
        </p>
      </div>
      <div v-if="isConfirming" class="flex gap-2">
        <UButton
          color="error"
          :loading="isBusy"
          @click="disconnect"
        >
          Disconnect
        </UButton>
        <UButton
          color="neutral"
          variant="outline"
          @click="isConfirming = false"
        >
          Keep connected
        </UButton>
      </div>
      <UButton
        v-else
        color="neutral"
        variant="outline"
        @click="isConfirming = true"
      >
        Disconnect
      </UButton>
    </div>
    <UButton
      v-if="!isWorking"
      class="mt-4"
      size="lg"
      icon="i-lucide-smartphone"
      @click="connect"
    >
      {{ status?.connected ? "Connect again" : "Connect with your phone" }}
    </UButton>
    <PhoneCodeDialog
      v-if="isCodeOpen"
      title="Connect Todoist"
      path="/connect/todoist"
      @close="isCodeOpen = false"
    />
  </section>
</template>
