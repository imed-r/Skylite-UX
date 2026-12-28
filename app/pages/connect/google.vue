<script setup lang="ts">
import type { Integration } from "~/types/database";

import { generateUniqueName, useIntegrations } from "~/composables/useIntegrations";

const { data: ways } = await useAsyncData("sign-in-ways", () => $fetch<{ google: boolean }>("/api/signIn"));
const { integrations, createIntegration } = useIntegrations();

const link = ref("");
const isBusy = ref(false);
const isDone = ref(false);
const problem = ref("");

async function attempt(action: () => Promise<void>) {
  if (isBusy.value)
    return;
  isBusy.value = true;
  problem.value = "";
  try {
    await action();
  }
  catch (error) {
    const { data } = error as { data?: { message?: string } };
    problem.value = data?.message ?? "Something went wrong. Please try again.";
  }
  isBusy.value = false;
}

function signIn() {
  return attempt(async () => {
    const { url } = await $fetch<{ url: string }>("/api/integrations/google_calendar/signIn", { method: "POST" });
    await navigateTo(url, { external: true });
  });
}

function sendLink() {
  return attempt(async () => {
    const taken = (integrations.value as Integration[]).map(integration => integration.name);
    await createIntegration({
      name: generateUniqueName("Google Calendar", taken),
      types: ["calendar"],
      service: "iCal",
      apiKey: null,
      baseUrl: link.value.trim(),
      icon: null,
      enabled: true,
      settings: { eventColor: "#06b6d4", user: [], useUserColors: false },
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    isDone.value = true;
  });
}
</script>

<template>
  <ConnectSteps
    title="Connect Google Calendar"
    :done="isDone ? 'Your events will appear on the display in a moment. You can put your phone away.' : ''"
    :problem="problem"
  >
    <template v-if="ways?.google">
      <p>Sign in, then choose which calendars to show.</p>
      <UButton
        size="xl"
        block
        :loading="isBusy"
        @click="signIn"
      >
        Sign in with Google
      </UButton>
      <p class="text-base text-muted">
        If Google says it hasn't verified this app, tap <b>Advanced</b> and then <b>Go to</b> the app.
      </p>
    </template>
    <details :open="!ways?.google">
      <summary class="cursor-pointer py-2 text-muted">
        {{ ways?.google ? "Only show a calendar, without signing in" : "Show a calendar with its private link" }}
      </summary>
      <form class="mt-2 space-y-4" @submit.prevent="sendLink">
        <p>The display will show these events but can't change them. This is easiest on a computer.</p>
        <ol class="list-decimal space-y-3 pl-5">
          <li>Open <b>calendar.google.com</b> and go to Settings.</li>
          <li>Under <b>Settings for my calendars</b>, choose your calendar.</li>
          <li>Scroll down to <b>Secret address in iCal format</b> and copy it.</li>
          <li>Paste it here.</li>
        </ol>
        <UInput
          v-model="link"
          size="xl"
          type="url"
          autocomplete="off"
          placeholder="https://calendar.google.com/..."
          aria-label="Secret address in iCal format"
          class="w-full"
        />
        <UButton
          type="submit"
          size="xl"
          block
          :loading="isBusy"
          :disabled="!link.trim()"
        >
          Show this calendar
        </UButton>
      </form>
    </details>
  </ConnectSteps>
</template>
