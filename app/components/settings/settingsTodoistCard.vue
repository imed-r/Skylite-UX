<script setup lang="ts">
import { useAlertToast } from "~/composables/useAlertToast";
import { formatAppInstant } from "~/lib/appTimezone";

type TodoistStatus = { connected: boolean; lastSyncedAt: string | null; error: string | null };

const { showError, showSuccess } = useAlertToast();
const { data: status, refresh } = useAsyncData(
  "todoist-status",
  () => $fetch<TodoistStatus>("/api/todoist"),
);
useLiveRefresh(["todoist-status"]);

const token = ref("");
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

async function run(action: () => Promise<TodoistStatus>, success: string) {
  if (isBusy.value)
    return;
  isBusy.value = true;
  try {
    status.value = await action();
    token.value = "";
    isConfirming.value = false;
    if (!status.value.error)
      showSuccess("Todoist", success);
    await refreshNuxtData(["todos", "native-shopping-lists"]);
  }
  catch (error) {
    const { data } = error as { data?: { message?: string } };
    showError("Todoist", data?.message ?? "Something went wrong. Please try again.");
    await refresh();
  }
  finally {
    isBusy.value = false;
  }
}

function connect() {
  return run(
    () => $fetch<TodoistStatus>("/api/todoist", { method: "POST", body: { token: token.value.trim() } }),
    "Connected. Tasks and shopping lists now stay in sync.",
  );
}

function disconnect() {
  return run(
    () => $fetch<TodoistStatus>("/api/todoist", { method: "DELETE" }),
    "Disconnected. Your lists were left as they are.",
  );
}
</script>

<template>
  <section class="min-w-0 bg-default rounded-lg shadow-sm border border-default p-4 sm:p-6">
    <h2 class="text-lg font-semibold text-highlighted">
      Todoist
    </h2>
    <p class="mt-1 text-sm text-muted">
      Keeps Tasks and the shopping lists in sync with the Todoist app on your phones, both ways.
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
    <form
      v-if="!status?.connected || status.error"
      class="mt-4 flex flex-col gap-2"
      @submit.prevent="connect"
    >
      <label for="todoist-token" class="font-medium text-highlighted">API token</label>
      <div class="flex flex-wrap gap-2">
        <UInput
          id="todoist-token"
          v-model="token"
          type="password"
          autocomplete="off"
          class="flex-1 min-w-48"
          placeholder="Paste your token here"
        />
        <UButton
          type="submit"
          :loading="isBusy"
          :disabled="!token.trim()"
        >
          {{ status?.connected ? "Reconnect" : "Connect" }}
        </UButton>
      </div>
      <p class="text-sm text-muted">
        In Todoist, open Settings, Integrations, Developer, then copy the API token.
      </p>
    </form>
  </section>
</template>
