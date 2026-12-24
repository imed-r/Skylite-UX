<script setup lang="ts">
import type { HomeDinner } from "~/types/home";

import HomeDinnerDialog from "~/components/home/homeDinnerDialog.vue";
import { useCalendar } from "~/composables/useCalendar";
import { useAppLayout } from "~/composables/useClientPreferences";
import { describeDinner, useDinners } from "~/composables/useDinners";
import { useLiveRefresh } from "~/composables/useLiveRefresh";
import { useStableDate } from "~/composables/useStableDate";
import {
  addAppDays,
  formatAppDateKey,
  formatAppDayNumeric,
  formatAppWeekdayShort,
  fromAppCalendarDate,
  toAppCalendarDate,
} from "~/lib/appTimezone";

const props = defineProps<{ initialDate?: Date | null }>();

const DINNERS_KEY = "meal-dinners";
const WEEK_DAYS = 7;

const { stableDate } = useStableDate();
const { getLocalWeekDays } = useCalendar();
const { isPhone, isWideLandscape, pageHeaderClass } = useAppLayout();

const currentDate = ref(props.initialDate ?? stableDate.value);
const editing = ref<{ start: string; days: number } | null>(null);

const today = computed(() => formatAppDateKey(stableDate.value));
const week = computed(() => getLocalWeekDays(currentDate.value).map(day => ({
  key: formatAppDateKey(day),
  weekday: formatAppWeekdayShort(day),
  number: formatAppDayNumeric(day),
})));
const { data: dinners, refresh } = useDinners(DINNERS_KEY, computed(() => ({
  start: week.value[0]!.key,
  end: week.value.at(-1)!.key,
})));
const dinnersByDate = computed(() =>
  new Map<string, HomeDinner>(dinners.value.map(dinner => [dinner.date, dinner])));

useLiveRefresh([DINNERS_KEY]);

function moveWeek(direction: 1 | -1) {
  currentDate.value = fromAppCalendarDate(
    addAppDays(toAppCalendarDate(currentDate.value), direction * WEEK_DAYS),
    { hour: 12 },
  );
}

async function handleSaved() {
  editing.value = null;
  await refresh();
}
</script>

<template>
  <div class="flex h-[calc(100dvh_-_2rem_-_var(--app-nav-offset))] w-full flex-col">
    <div
      class="sticky top-0 z-40 border-b border-default bg-default"
      :class="pageHeaderClass"
    >
      <GlobalDateHeader
        :show-navigation="true"
        :current-date="currentDate"
        view="week"
        @previous="moveWeek(-1)"
        @next="moveWeek(1)"
        @today="currentDate = stableDate"
        @date-change="(date) => (currentDate = date)"
      />
    </div>

    <div class="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3 sm:p-4">
      <div class="flex shrink-0 items-center justify-between gap-2">
        <h1 class="text-xl font-semibold text-highlighted">
          Dinners
        </h1>
        <UButton
          icon="i-lucide-calendar-plus"
          @click="editing = { start: week[0]!.key, days: WEEK_DAYS }"
        >
          Plan the week
        </UButton>
      </div>
      <div
        class="grid flex-1 gap-3"
        :class="isWideLandscape ? 'grid-cols-7' : isPhone ? 'content-start' : 'auto-rows-fr'"
      >
        <button
          v-for="day in week"
          :key="day.key"
          type="button"
          class="flex min-w-0 rounded-xl border p-3 text-left focus-visible:outline-3 focus-visible:outline-primary cursor-pointer"
          :class="[
            isWideLandscape ? 'flex-col gap-4' : 'items-center gap-4',
            day.key === today ? 'border-primary bg-primary/10' : 'border-default bg-muted/40',
            { 'opacity-60': day.key < today },
          ]"
          @click="editing = { start: day.key, days: 1 }"
        >
          <span
            class="flex shrink-0 items-center gap-2 text-lg text-muted"
            :class="{ 'w-20': !isWideLandscape }"
          >
            {{ day.weekday }}
            <strong class="text-2xl text-highlighted">{{ day.number }}</strong>
          </span>
          <span v-if="dinnersByDate.get(day.key)" class="min-w-0">
            <strong class="block text-xl leading-tight break-words text-highlighted">
              {{ dinnersByDate.get(day.key)!.title }}
            </strong>
            <span class="mt-1 block text-muted">{{ describeDinner(dinnersByDate.get(day.key)!) }}</span>
          </span>
          <span
            v-else
            class="flex items-center gap-2 text-muted"
            :class="{ 'flex-1 flex-col justify-center self-center': isWideLandscape }"
          >
            <UIcon name="i-lucide-plus" class="size-6" />
            Add dinner
          </span>
        </button>
      </div>
    </div>

    <HomeDinnerDialog
      v-if="editing"
      :dinners="dinners"
      :start-date="editing.start"
      :days="editing.days"
      @close="editing = null"
      @saved="handleSaved"
    />
  </div>
</template>
