<script setup lang="ts">
import type { WallStatus } from "~/lib/wallHelper";

import PhoneCodeDialog from "~/components/connect/phoneCodeDialog.vue";
import { getWallStatus, isOnWall, WALL_HELPER } from "~/lib/wallHelper";

type WifiNetwork = { name: string; signal: number; security: "open" | "password" | "unsupported" };
const POLL_MS = 2000;

const { dialogPanelClass, dialogBarClass } = useAppLayout();
const panelClass = computed(() => dialogPanelClass("w-[min(520px,calc(100vw-1rem))]"));

const isWall = ref(false);
const isReady = ref(false);
const status = ref<WallStatus | null>(null);
const networks = ref<WifiNetwork[] | null>(null);
const isCodeOpen = ref(false);
const isScanning = ref(false);
const isSending = ref(false);
const message = ref("");
const selected = ref<WifiNetwork | null>(null);
const isOther = ref(false);
const otherName = ref("");
const password = ref("");
const isPasswordShown = ref(false);
let timer: ReturnType<typeof setTimeout> | undefined;
let isGone = false;

const isConnecting = computed(() => isSending.value || status.value?.state === "connecting");
const needsPassword = computed(() => isOther.value || selected.value?.security === "password");
const isFormOpen = computed(() => isOther.value || !!selected.value);
const canConnect = computed(() => {
  const isLongEnough = password.value.length >= 8;
  if (isOther.value)
    return !!otherName.value && (isLongEnough || !password.value);
  return selected.value?.security === "open" || isLongEnough;
});

function getSignalIcon(signal: number) {
  if (signal >= -60)
    return "i-lucide-wifi";
  return signal >= -72 ? "i-lucide-wifi-high" : "i-lucide-wifi-low";
}

async function loadStatus() {
  try {
    status.value = await getWallStatus();
  }
  catch {
    if (!isConnecting.value)
      status.value = null;
  }
}

async function scan() {
  if (isScanning.value)
    return;
  isScanning.value = true;
  message.value = "";
  try {
    networks.value = await $fetch<WifiNetwork[]>(`${WALL_HELPER}/networks`, { timeout: 30000 });
  }
  catch {
    message.value = "Couldn't look for networks. Please try again.";
  }
  finally {
    isScanning.value = false;
  }
}

function choose(network: WifiNetwork | null) {
  selected.value = network;
  isOther.value = !network;
  otherName.value = "";
  password.value = "";
  isPasswordShown.value = false;
  message.value = "";
}

function closeForm() {
  choose(null);
  isOther.value = false;
}

function cancel() {
  if (!isConnecting.value)
    closeForm();
}

async function watchConnection() {
  await loadStatus();
  if (isGone)
    return;
  if (status.value?.state === "connecting") {
    timer = setTimeout(watchConnection, POLL_MS);
    return;
  }
  if (status.value?.state === "failed") {
    message.value = status.value.message ?? "Couldn't connect.";
  }
  else {
    closeForm();
    networks.value = null;
  }
}

async function connect() {
  if (isConnecting.value || !canConnect.value)
    return;
  isSending.value = true;
  message.value = "";
  try {
    await $fetch(`${WALL_HELPER}/connect`, {
      method: "POST",
      body: {
        name: isOther.value ? otherName.value : selected.value?.name,
        password: needsPassword.value ? password.value : "",
        hidden: isOther.value,
      },
    });
    await watchConnection();
  }
  catch (error) {
    const { data } = error as { data?: { message?: string } };
    message.value = data?.message ?? "Couldn't connect. Please try again.";
  }
  finally {
    isSending.value = false;
  }
}

onMounted(async () => {
  isWall.value = isOnWall();
  if (isWall.value) {
    await loadStatus();
    if (status.value?.state === "connecting")
      watchConnection();
  }
  isReady.value = true;
});
onBeforeUnmount(() => {
  isGone = true;
  clearTimeout(timer);
});
</script>

<template>
  <section class="min-w-0 bg-default rounded-lg shadow-sm border border-default p-4 sm:p-6">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h2 class="text-lg font-semibold text-highlighted">
        WiFi
      </h2>
      <UButton
        v-if="status"
        icon="i-lucide-search"
        :loading="isScanning"
        :disabled="isConnecting"
        @click="scan"
      >
        {{ networks ? "Look again" : "Change network" }}
      </UButton>
    </div>

    <p v-if="!isReady" class="mt-1 text-sm text-muted">
      Checking the connection...
    </p>
    <p v-else-if="!isWall" class="mt-1 text-sm text-muted">
      To change the wall display's WiFi, open Settings on the wall display itself.
    </p>
    <p v-else-if="!status" class="mt-1 text-sm text-muted">
      WiFi can't be changed from this screen right now.
    </p>

    <template v-else>
      <div class="mt-2" role="status">
        <p class="font-medium text-highlighted">
          <template v-if="isConnecting">
            Connecting to {{ status.network ?? "the network" }}. This can take a minute.
          </template>
          <template v-else>
            {{ status.current ? `Connected to ${status.current}` : "Not connected to WiFi" }}
          </template>
        </p>
        <p v-if="status.address && !isConnecting" class="text-sm text-muted">
          Phones and tablets on this WiFi open http://{{ status.address }}:3000
        </p>
      </div>
      <UButton
        v-if="status.address && !isConnecting"
        class="mt-3"
        color="neutral"
        variant="outline"
        icon="i-lucide-qr-code"
        @click="isCodeOpen = true"
      >
        Open Skylite on a phone
      </UButton>
      <PhoneCodeDialog
        v-if="isCodeOpen"
        title="Open Skylite on a phone"
        path="/home"
        note="Add the page to your home screen to keep it handy."
        @close="isCodeOpen = false"
      />

      <p
        v-if="message && !isFormOpen"
        class="mt-3 text-error"
        role="alert"
      >
        {{ message }}
      </p>
      <p v-if="isScanning && !networks" class="mt-3 text-muted">
        Looking for networks...
      </p>

      <ul v-if="networks" class="mt-4 divide-y divide-default rounded-lg border border-default">
        <li v-for="network in networks" :key="network.name">
          <button
            type="button"
            class="flex min-h-12 w-full items-center gap-3 px-3 py-2 text-left disabled:opacity-60"
            :disabled="isConnecting || network.security === 'unsupported' || network.name === status.current"
            @click="choose(network)"
          >
            <UIcon :name="getSignalIcon(network.signal)" class="size-5 shrink-0" />
            <span class="min-w-0 flex-1 truncate font-medium text-highlighted">{{ network.name }}</span>
            <span v-if="network.name === status.current" class="text-sm text-muted">Connected</span>
            <span v-else-if="network.security === 'unsupported'" class="text-sm text-muted">Not supported</span>
            <span v-else-if="network.security === 'open'" class="text-sm text-muted">No password</span>
            <UIcon
              v-else
              name="i-lucide-lock"
              class="size-4 shrink-0 text-muted"
            />
          </button>
        </li>
        <li>
          <button
            type="button"
            class="flex min-h-12 w-full items-center gap-3 px-3 py-2 text-left disabled:opacity-60"
            :disabled="isConnecting"
            @click="choose(null)"
          >
            <UIcon name="i-lucide-plus" class="size-5 shrink-0" />
            <span class="font-medium text-highlighted">Another network</span>
          </button>
        </li>
      </ul>

      <!-- Near the top, so the on-screen keyboard leaves the buttons visible -->
      <div
        v-if="isFormOpen"
        class="fixed inset-0 z-[100] flex items-start justify-center bg-black/50 pt-16"
        @click="cancel"
      >
        <form
          class="flex flex-col overflow-hidden bg-default text-base"
          :class="panelClass"
          role="dialog"
          aria-modal="true"
          aria-labelledby="wifi-title"
          autocomplete="off"
          @click.stop
          @keydown.esc="cancel"
          @submit.prevent="connect"
        >
          <div class="shrink-0 border-b border-default" :class="dialogBarClass">
            <h3 id="wifi-title" class="truncate text-base font-semibold leading-6">
              {{ selected ? `Connect to ${selected.name}` : "Connect to another network" }}
            </h3>
          </div>
          <div class="flex flex-1 min-h-0 flex-col gap-4 overflow-y-auto p-4">
            <div v-if="isOther" class="flex flex-col gap-1">
              <label for="wifi-name" class="font-medium text-highlighted">Network name</label>
              <UInput
                id="wifi-name"
                v-model="otherName"
                size="xl"
                autofocus
                autocomplete="off"
                autocapitalize="none"
                :disabled="isConnecting"
              />
            </div>
            <div v-if="needsPassword" class="flex flex-col gap-1">
              <label for="wifi-password" class="font-medium text-highlighted">Password</label>
              <div class="flex gap-2">
                <UInput
                  id="wifi-password"
                  v-model="password"
                  size="xl"
                  :autofocus="!isOther"
                  :type="isPasswordShown ? 'text' : 'password'"
                  autocomplete="off"
                  autocapitalize="none"
                  class="min-w-0 flex-1"
                  :disabled="isConnecting"
                />
                <UButton
                  color="neutral"
                  variant="outline"
                  size="xl"
                  :icon="isPasswordShown ? 'i-lucide-eye-off' : 'i-lucide-eye'"
                  :aria-label="isPasswordShown ? 'Hide password' : 'Show password'"
                  @click="isPasswordShown = !isPasswordShown"
                />
              </div>
              <p v-if="isOther" class="text-sm text-muted">
                Leave the password empty if the network has none
              </p>
            </div>
            <p
              v-if="message"
              class="text-error"
              role="alert"
            >
              {{ message }}
            </p>
            <p class="text-sm text-muted" role="status">
              {{ isConnecting
                ? "Connecting. This can take a minute."
                : "If it doesn't work, this screen goes back to its current network." }}
            </p>
          </div>
          <div class="shrink-0 flex justify-end gap-2 border-t border-default" :class="dialogBarClass">
            <UButton
              color="neutral"
              variant="outline"
              size="lg"
              :disabled="isConnecting"
              @click="cancel"
            >
              Cancel
            </UButton>
            <UButton
              type="submit"
              size="lg"
              :loading="isConnecting"
              :disabled="!canConnect"
            >
              Connect
            </UButton>
          </div>
        </form>
      </div>
    </template>
  </section>
</template>
