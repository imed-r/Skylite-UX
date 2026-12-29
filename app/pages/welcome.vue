<script setup lang="ts">
import type { HomeWeatherResponse } from "~/types/home";

import PhoneCodeDialog from "~/components/connect/phoneCodeDialog.vue";
import ThemeGrid from "~/components/family/themeGrid.vue";
import HomeLocationSearch from "~/components/home/homeLocationSearch.vue";
import SettingsTodoistCard from "~/components/settings/settingsTodoistCard.vue";
import SettingsWifiCard from "~/components/settings/settingsWifiCard.vue";
import { getWallStatus, isOnWall } from "~/lib/wallHelper";
import { getErrorMessage } from "~/types/errors";

const COLORS = ["#3f7fc4", "#d9603b", "#3f8f5f", "#8a5bb5", "#d6992b", "#cf5c8f", "#2f8f94", "#7a6552"];
const STEPS = ["hello", "wifi", "place", "family", "calendar", "lists", "theme", "done"] as const;
type Step = typeof STEPS[number];

const route = useRoute();
const { users, createUser, deleteUser } = useUsers();
const { isCodeOpen, connected, connectCalendar } = useCalendarConnection();
const { data: weather } = await useAsyncData("home-weather", () => $fetch<HomeWeatherResponse>("/api/home/weather").catch(() => ({ weather: null })));
const place = ref("");
const placeName = computed(() => place.value || weather.value?.weather?.location.name);

// The step is part of the address, so a page that starts over stays where it was.
const hasWifi = ref(false);
const steps = computed(() => STEPS.filter(step => step !== "wifi" || hasWifi.value));
const step = computed<Step>(() => steps.value.find(item => item === route.query.step) ?? "hello");
const position = computed(() => steps.value.indexOf(step.value));
const isLast = computed(() => step.value === "done");

const name = ref("");
const isBusy = ref(false);
const problem = ref("");

/** Leaving a step empty is fine; the button only says so. */
const nextLabel = computed(() => {
  const isEmpty = {
    place: !placeName.value,
    family: !users.value.length,
    calendar: !connected.value.length,
  }[step.value as string];
  if (step.value === "hello")
    return "Let's start";
  return isEmpty ? "Skip for now" : "Next";
});

function go(offset: number) {
  problem.value = "";
  return navigateTo({ path: "/welcome", query: { step: steps.value[position.value + offset] } }, { replace: true });
}

async function next() {
  if (step.value === "family" && name.value.trim() && !await addPerson())
    return;
  await go(1);
}

async function addPerson() {
  if (!name.value.trim() || isBusy.value)
    return false;
  isBusy.value = true;
  problem.value = "";
  try {
    const taken = users.value.map(user => user.color);
    await createUser({
      name: name.value.trim().slice(0, 60),
      email: "",
      avatar: "",
      todoOrder: users.value.length,
      color: COLORS.find(color => !taken.includes(color)) ?? COLORS[users.value.length % COLORS.length]!,
    });
    name.value = "";
    return true;
  }
  catch (error) {
    problem.value = getErrorMessage(error, "That name could not be saved. Please try again.");
    return false;
  }
  finally {
    isBusy.value = false;
  }
}

async function finish() {
  isBusy.value = true;
  try {
    await $fetch("/api/display/setup", { method: "PUT" });
    await navigateTo("/home");
  }
  catch (error) {
    problem.value = getErrorMessage(error, "Something went wrong. Please try again.");
  }
  isBusy.value = false;
}

onMounted(async () => {
  if (isOnWall())
    hasWifi.value = Boolean(await getWallStatus().catch(() => null));
});
</script>

<template>
  <div class="flex min-h-[calc(100dvh_-_2rem)] flex-col">
    <div
      class="flex justify-center gap-2 pt-6"
      role="status"
      :aria-label="`Step ${position + 1} of ${steps.length}`"
    >
      <span
        v-for="(item, i) in steps"
        :key="item"
        class="h-2 rounded-full"
        :class="i === position ? 'w-8 bg-primary' : 'w-2 bg-accented'"
      />
    </div>

    <div class="flex flex-1 flex-col items-center overflow-y-auto px-5 py-8">
      <div class="w-full space-y-6 text-lg" :class="step === 'theme' ? 'max-w-5xl' : 'max-w-2xl'">
        <template v-if="step === 'hello'">
          <h1 class="welcome-title">
            Welcome!
          </h1>
          <p>
            This display shows your family's calendar, lists, dinners and chores. Setting it up takes about
            10 minutes. Have your phone ready.
          </p>
          <p class="text-muted">
            You can skip any step and do it later in Settings.
          </p>
        </template>

        <template v-else-if="step === 'wifi'">
          <h1 class="welcome-title">
            Connect to your WiFi
          </h1>
          <p>Tap <b>Change network</b>, choose your WiFi and type its password.</p>
          <SettingsWifiCard />
        </template>

        <template v-else-if="step === 'place'">
          <h1 class="welcome-title">
            Where do you live?
          </h1>
          <p>Type your ZIP code. It sets the clock and the weather.</p>
          <p
            v-if="placeName"
            class="flex items-center gap-3 font-medium text-highlighted"
            role="status"
          >
            <UIcon name="i-lucide-circle-check" class="size-7 shrink-0 text-primary" />
            {{ placeName }}
          </p>
          <HomeLocationSearch @saved="place = $event.name" />
          <p class="text-sm text-muted">
            Your town and its approximate coordinates are sent to Open-Meteo to get the forecast.
          </p>
        </template>

        <template v-else-if="step === 'family'">
          <h1 class="welcome-title">
            Who lives here?
          </h1>
          <p>Add everyone in the family. Children can then have their own chores.</p>
          <form class="flex gap-2" @submit.prevent="addPerson">
            <UInput
              v-model="name"
              size="xl"
              class="flex-1"
              autocomplete="off"
              placeholder="First name"
              aria-label="First name"
              maxlength="60"
            />
            <UButton
              type="submit"
              size="xl"
              icon="i-lucide-plus"
              :loading="isBusy"
              :disabled="!name.trim()"
            >
              Add
            </UButton>
          </form>
          <ul v-if="users.length" class="flex flex-wrap gap-3">
            <li
              v-for="user in users"
              :key="user.id"
              class="flex items-center gap-3 rounded-full bg-elevated py-2 pl-3 pr-2 font-medium text-highlighted"
            >
              <span class="size-5 rounded-full" :style="{ background: user.color ?? undefined }" />
              {{ user.name }}
              <UButton
                color="neutral"
                variant="ghost"
                icon="i-lucide-x"
                :aria-label="`Remove ${user.name}`"
                @click="deleteUser(user.id)"
              />
            </li>
          </ul>
        </template>

        <template v-else-if="step === 'calendar'">
          <h1 class="welcome-title">
            Your calendar
          </h1>
          <p>Connect Google Calendar and your events show up here. What you add here also lands on your phone.</p>
          <p
            v-for="calendar in connected"
            :key="calendar.id"
            class="flex items-center gap-3 font-medium text-highlighted"
            role="status"
          >
            <UIcon name="i-lucide-circle-check" class="size-7 shrink-0 text-primary" />
            {{ calendar.name }} is connected
          </p>
          <UButton
            size="xl"
            icon="i-lucide-smartphone"
            @click="connectCalendar"
          >
            {{ connected.length ? "Connect another account" : "Connect Google Calendar" }}
          </UButton>
          <PhoneCodeDialog
            v-if="isCodeOpen"
            title="Connect Google Calendar"
            path="/connect/google"
            @close="isCodeOpen = false"
          />
        </template>

        <template v-else-if="step === 'lists'">
          <h1 class="welcome-title">
            Tasks and shopping on your phone
          </h1>
          <p>
            With the free Todoist app, everyone can see and change the family's lists from anywhere. Without it,
            the lists still work on this display.
          </p>
          <SettingsTodoistCard />
        </template>

        <template v-else-if="step === 'theme'">
          <h1 class="welcome-title">
            Pick a look
          </h1>
          <ThemeGrid />
        </template>

        <template v-else>
          <h1 class="welcome-title">
            You're all set
          </h1>
          <p>Everything can be changed later in Settings. Two things worth knowing:</p>
          <ul class="list-disc space-y-3 pl-6">
            <li>To use Skylite on a phone, open <b>Settings</b>, then <b>Open Skylite on a phone</b>.</li>
            <li>Before you unplug or move the display, turn it off in <b>Settings</b>.</li>
          </ul>
        </template>

        <p
          v-if="problem"
          class="text-error"
          role="alert"
        >
          {{ problem }}
        </p>
      </div>
    </div>

    <div class="sticky bottom-0 flex justify-between gap-3 border-t border-default bg-default p-4">
      <UButton
        v-if="position > 0"
        color="neutral"
        variant="outline"
        size="xl"
        @click="go(-1)"
      >
        Back
      </UButton>
      <UButton
        v-else
        color="neutral"
        variant="ghost"
        size="xl"
        @click="finish"
      >
        Skip setup
      </UButton>
      <UButton
        size="xl"
        class="min-w-40 justify-center"
        :loading="isBusy"
        @click="isLast ? finish() : next()"
      >
        {{ isLast ? "Finish" : nextLabel }}
      </UButton>
    </div>
  </div>
</template>

<style scoped>
.welcome-title {
  font-family: var(--app-font-display);
  font-size: 2.25rem;
  line-height: 1.15;
  color: var(--t-ink);
}
</style>
