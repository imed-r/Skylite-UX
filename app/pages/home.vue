<script setup lang="ts">
import { useElementSize, useIntervalFn } from "@vueuse/core";

import type { HomeDayPlanItem } from "~/lib/home";
import type { CalendarEvent } from "~/types/calendar";
import type { HomeWeatherResponse } from "~/types/home";

import TimerDial from "~/components/family/timerDial.vue";
import HomeChoresCard from "~/components/home/homeChoresCard.vue";
import HomeDetailsDialog from "~/components/home/homeDetailsDialog.vue";
import HomeDinnerDialog from "~/components/home/homeDinnerDialog.vue";
import HomeListsCard from "~/components/home/homeListsCard.vue";
import HomeLocationDialog from "~/components/home/homeLocationDialog.vue";
import { useCalendar } from "~/composables/useCalendar";
import { describeDinner, useDinners } from "~/composables/useDinners";
import { useDisplayTheme } from "~/composables/useDisplayTheme";
import { useIdleCount } from "~/composables/useIdleReturn";
import { useLiveRefresh } from "~/composables/useLiveRefresh";
import { useMealPlans } from "~/composables/useMealPlans";
import { useStableDate } from "~/composables/useStableDate";
import { formatCountdown, useTimers } from "~/composables/useTimers";
import { useUsers } from "~/composables/useUsers";
import {
  addAppDays,
  formatAppDateKey,
  formatAppInstant,
  fromAppCalendarDate,
  toAppCalendarDate,
} from "~/lib/appTimezone";
import {
  buildAgenda,
  buildDayPlan,
  describeWeather,
  formatHomeClock,
  formatWallTime,
  getUserBadge,
  trimAgenda,
} from "~/lib/home";

const AGENDA_ROWS = 6;
const COMING_DAYS = 5;
const DINNER_DAYS = 7;
// Heights inside a day's box, in the design pixels used by the styles below
const DAY_EVENT_HEIGHT = 60;
const DAY_EVENT_LINE = 28;
const DAY_EVENT_GAP = 10;
const DAY_MORE_HEIGHT = 30;
const FALLBACK_COLOR = "#0e7490";

const { stableDate } = useStableDate();
const { allEvents } = useCalendar();
const { users } = useUsers();
const { meals } = useMealPlans();
const { theme, isPickerOpen } = useDisplayTheme();
const { timers } = useTimers();

const now = ref(new Date(stableDate.value));
const isDinnerDialogOpen = ref(false);
const isLocationDialogOpen = ref(false);
const details = ref<{ day?: Date; event?: CalendarEvent } | null>(null);

const today = computed(() => formatAppDateKey(now.value));
const lastDinnerDate = computed(() =>
  formatAppDateKey(addAppDays(toAppCalendarDate(now.value), DINNER_DAYS - 1)));

const { data: dinners, refresh: refreshDinners } = await useDinners(
  "home-dinners",
  computed(() => ({ start: today.value, end: lastDinnerDate.value })),
);

const {
  data: weatherData,
  error: weatherError,
  refresh: refreshWeather,
} = useAsyncData(
  "home-weather",
  () => $fetch<HomeWeatherResponse>("/api/home/weather"),
  { server: false, lazy: true },
);

const weather = computed(() => weatherData.value?.weather ?? null);
const todayWeather = computed(() => weather.value?.days.find(day => day.date === today.value));
const conditions = computed(() =>
  weather.value ? describeWeather(weather.value.code, weather.value.isDay) : null);

const clock = computed(() => formatHomeClock(now.value));
const dateLabel = computed(() =>
  formatAppInstant(now.value, { weekday: "long", month: "long", day: "numeric" }, "en-US"));

const events = computed(() => allEvents.value as CalendarEvent[]);
const agenda = computed(() => trimAgenda(buildAgenda(events.value, now.value), AGENDA_ROWS));

const comingDays = computed(() => {
  const first = toAppCalendarDate(now.value);
  return Array.from({ length: COMING_DAYS }, (_, i) => {
    const day = fromAppCalendarDate(addAppDays(first, i + 1), { hour: 12 });
    const key = formatAppDateKey(day);
    const forecast = weather.value?.days.find(item => item.date === key);
    return {
      key,
      label: `${formatAppInstant(day, { weekday: "short" }, "en-US")} ${formatAppInstant(day, { day: "numeric" }, "en-US")}`,
      day,
      plan: buildDayPlan(events.value, day),
      forecast: forecast ? { ...forecast, ...describeWeather(forecast.code) } : null,
    };
  });
});

const dayList = ref<HTMLElement[]>([]);
const ruler = ref<HTMLElement | null>(null);
const { height: dayListHeight } = useElementSize(() => dayList.value[0]);
const { width: rulerWidth } = useElementSize(ruler);
/** Room for events in each coming day, which grows as today's list gets shorter */
const dayRoom = computed(() => rulerWidth.value ? dayListHeight.value / (rulerWidth.value / 100) : 0);

function fitDay(plan: HomeDayPlanItem[]) {
  const rowsHeight = (count: number, height: number) => count * (height + DAY_EVENT_GAP) - DAY_EVENT_GAP;
  if (rowsHeight(plan.length, DAY_EVENT_HEIGHT) <= dayRoom.value) {
    const roomy = rowsHeight(plan.length, DAY_EVENT_HEIGHT + DAY_EVENT_LINE) <= dayRoom.value;
    return { visible: plan, hidden: 0, roomy };
  }
  const count = Math.floor((dayRoom.value - DAY_MORE_HEIGHT) / (DAY_EVENT_HEIGHT + DAY_EVENT_GAP));
  const visible = plan.slice(0, Math.max(1, count));
  return { visible, hidden: plan.length - visible.length, roomy: false };
}

const detailsProps = computed(() => {
  if (!details.value)
    return null;
  const key = details.value.day && formatAppDateKey(details.value.day);
  return {
    ...details.value,
    events: events.value,
    forecast: weather.value?.days.find(item => item.date === key),
    dinner: dinners.value.find(item => item.date === key),
  };
});

const dinner = computed(() => {
  const planned = dinners.value.find(item => item.date === today.value);
  if (planned) {
    return { title: planned.title, detail: describeDinner(planned) };
  }
  const meal = meals.value.find(item => item.date === today.value && item.entryType === "dinner");
  return meal ? { title: meal.title, detail: meal.text } : null;
});

function getEventColor(event: CalendarEvent) {
  return (Array.isArray(event.color) ? event.color[0] : event.color) || FALLBACK_COLOR;
}

async function handleLocationSaved() {
  isLocationDialogOpen.value = false;
  await refreshWeather();
}

async function handleDinnersSaved() {
  isDinnerDialogOpen.value = false;
  await refreshDinners();
}

onMounted(() => {
  now.value = new Date();
});

// On a full day the list scrolls, so keep the current or next event in sight.
const highlightedId = computed(() => agenda.value.visible.find(item => item.highlighted)?.event.id);
watch(highlightedId, async () => {
  await nextTick();
  const row = document.querySelector<HTMLElement>(".home-event.is-highlighted");
  const list = row?.closest("ul");
  if (row && list)
    list.scrollTop = row.offsetTop - list.offsetTop;
});

// Left alone, the screen goes back to a clean home page.
watch(useIdleCount(), () => {
  details.value = null;
  isDinnerDialogOpen.value = false;
  isLocationDialogOpen.value = false;
  isPickerOpen.value = false;
  window.scrollTo({ top: 0 });
});

useIntervalFn(() => {
  now.value = new Date();
}, 5000);

// The wall display stays open all day, so pick up changes made on other devices.
useLiveRefresh([
  "calendar-events",
  "todos",
  "todo-columns",
  "native-shopping-lists",
  "users",
  "home-dinners",
  "chores",
]);

useIntervalFn(() => refreshWeather(), 10 * 60_000);
</script>

<template>
  <div class="home">
    <header class="home-header">
      <div class="home-card home-now">
        <div class="home-clock">
          {{ clock }}
        </div>
        <h1 class="home-date">
          {{ dateLabel }}
        </h1>
        <button
          type="button"
          class="home-theme"
          aria-label="Change theme"
          @click="isPickerOpen = true"
        >
          <img :src="`/art/themes/${theme}.svg`" alt="">
        </button>
      </div>
      <button
        type="button"
        class="home-card home-weather"
        aria-label="Change weather location"
        @click="isLocationDialogOpen = true"
      >
        <template v-if="weather && conditions">
          <UIcon :name="conditions.icon" class="home-weather-icon" />
          <span class="home-temperature">{{ weather.temperature }}°</span>
          <span class="home-conditions">
            <strong>{{ conditions.label }}{{ weather.until ? ` until ${formatWallTime(weather.until)}` : "" }}</strong>
            <span v-if="todayWeather">High {{ todayWeather.high }}°, low {{ todayWeather.low }}°</span>
          </span>
        </template>
        <span v-else-if="weatherError" class="home-conditions">Weather unavailable</span>
        <span v-else-if="weatherData" class="home-weather-setup">
          <UIcon name="i-lucide-map-pin" />
          Set weather location
        </span>
      </button>
    </header>

    <div v-if="timers.length" class="home-timers">
      <NuxtLink
        v-for="timer in timers"
        :key="timer.id"
        to="/timer"
        class="home-card home-timer"
      >
        <TimerDial
          class="home-timer-dial"
          :left="timer.left"
          :duration-ms="timer.durationMs"
          :chore="timer.chore"
          :color="timer.user.color || 'var(--t-accent)'"
          :label="timer.user.name"
        />
        <strong>{{ timer.user.name }}</strong>
        <span class="home-timer-left">{{ timer.isOver ? "Time's up!" : formatCountdown(timer.left) }}</span>
      </NuxtLink>
    </div>

    <div class="home-body">
      <div class="home-main">
        <section class="home-card home-agenda" aria-labelledby="home-agenda-title">
          <div class="home-card-header">
            <h2 id="home-agenda-title">
              <UIcon name="i-lucide-calendar-days" />
              Today
            </h2>
            <button
              type="button"
              class="home-more home-muted"
              @click="details = { day: now }"
            >
              {{ agenda.hidden ? `${agenda.hidden} more` : "Whole day" }}
              <UIcon name="i-lucide-chevron-right" />
            </button>
          </div>
          <ul v-if="agenda.visible.length" class="home-events">
            <li
              v-for="item in agenda.visible"
              :key="item.event.id"
            >
              <button
                type="button"
                class="home-event"
                :class="{ 'is-highlighted': item.highlighted, 'is-past': item.state === 'past' }"
                @click="details = { event: item.event }"
              >
                <span class="home-event-time">{{ item.time }}</span>
                <span class="home-event-title">{{ item.event.title }}</span>
                <span class="home-event-note">{{ item.note }}</span>
                <span class="home-event-people">
                  <template v-if="item.event.users?.length">
                    <span
                      v-for="badge in item.event.users.map(user => getUserBadge(user, users))"
                      :key="badge.id"
                      role="img"
                      class="home-badge"
                      :aria-label="badge.name"
                      :style="badge.style"
                    >{{ badge.letter }}</span>
                  </template>
                  <span
                    v-else
                    class="home-dot"
                    aria-hidden="true"
                    :style="{ background: getEventColor(item.event) }"
                  />
                </span>
              </button>
            </li>
          </ul>
          <p v-else class="home-empty">
            Nothing on the calendar today
          </p>
        </section>

        <HomeChoresCard class="home-card home-chores" />

        <section class="home-card home-week" aria-labelledby="home-week-title">
          <h2 id="home-week-title">
            <UIcon name="i-lucide-calendar-range" />
            Coming up
          </h2>
          <div ref="ruler" class="home-ruler" />
          <div class="home-days">
            <button
              v-for="day in comingDays"
              :key="day.key"
              type="button"
              class="home-day"
              @click="details = { day: day.day }"
            >
              <span class="home-day-header">
                <strong>{{ day.label }}</strong>
                <UIcon
                  v-if="day.forecast"
                  :name="day.forecast.icon"
                  class="home-day-icon"
                  :aria-label="day.forecast.label"
                />
              </span>
              <span v-if="day.forecast" class="home-day-weather home-muted">{{ day.forecast.high }}° / {{ day.forecast.low }}°</span>
              <span
                ref="dayList"
                class="home-day-events"
                :class="{ 'is-roomy': fitDay(day.plan).roomy }"
              >
                <span
                  v-for="item in fitDay(day.plan).visible"
                  :key="item.event.id"
                  class="home-day-event"
                  :style="{ borderColor: getEventColor(item.event) }"
                >
                  <span class="home-day-title">{{ item.event.title }}</span>
                  <span class="home-day-time home-muted">{{ item.time }}</span>
                </span>
                <span v-if="fitDay(day.plan).hidden" class="home-muted">+{{ fitDay(day.plan).hidden }} more</span>
                <span v-if="!day.plan.length" class="home-muted">Nothing planned</span>
              </span>
            </button>
          </div>
        </section>
      </div>

      <div class="home-side">
        <button
          type="button"
          class="home-card home-dinner"
          @click="isDinnerDialogOpen = true"
        >
          <span class="home-dinner-text">
            <span class="home-dinner-label">Dinner tonight</span>
            <strong class="home-dinner-title">{{ dinner?.title ?? "What's for dinner?" }}</strong>
            <span>{{ dinner ? dinner.detail : "Tap to plan the week" }}</span>
          </span>
          <svg
            class="home-plate"
            viewBox="0 0 280 280"
            aria-hidden="true"
          >
            <circle
              cx="146"
              cy="150"
              r="126"
              fill="var(--section)"
            />
            <circle
              cx="140"
              cy="140"
              r="126"
              fill="#ffffff"
            />
            <circle
              cx="140"
              cy="140"
              r="92"
              fill="#e8edf7"
            />
            <path d="M78 128c4-38 44-56 76-40 24 12 22 40 2 54-22 16-34 34-56 28-16-4-24-22-22-42Z" fill="#c2620c" />
            <path
              d="M88 124c6-26 34-38 56-28"
              fill="none"
              stroke="#f0a04b"
              stroke-width="9"
              stroke-linecap="round"
            />
            <g fill="#f5c451">
              <rect
                x="150"
                y="150"
                width="34"
                height="26"
                rx="9"
                transform="rotate(18 167 163)"
              />
              <rect
                x="118"
                y="178"
                width="34"
                height="26"
                rx="9"
                transform="rotate(-14 135 191)"
              />
              <rect
                x="158"
                y="184"
                width="32"
                height="24"
                rx="9"
                transform="rotate(-30 174 196)"
              />
            </g>
            <g
              fill="none"
              stroke="#3f8f3a"
              stroke-width="9"
              stroke-linecap="round"
            >
              <path d="M182 88l22 40" />
              <path d="M196 82l18 38" />
            </g>
          </svg>
        </button>

        <HomeListsCard
          class="home-lists"
          :now="now"
        />
      </div>
    </div>

    <HomeDetailsDialog
      v-if="detailsProps"
      v-bind="detailsProps"
      @close="details = null"
    />
    <HomeDinnerDialog
      v-if="isDinnerDialogOpen"
      :dinners="dinners"
      :start-date="today"
      :days="DINNER_DAYS"
      @close="isDinnerDialogOpen = false"
      @saved="handleDinnersSaved"
    />
    <HomeLocationDialog
      v-if="isLocationDialogOpen"
      :current="weather?.location.name"
      @close="isLocationDialogOpen = false"
      @saved="handleLocationSaved"
    />
  </div>
</template>

<style scoped>
/*
 * Sizes are in design pixels from a 1920x1080 wall display. --u is one design pixel,
 * so the layout keeps its proportions on other landscape screens.
 */
.home {
  --u: 0.7px;
  min-height: calc(100dvh - var(--app-nav-offset, 0px));
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: calc(24 * var(--u));
  color: var(--t-ink);
  font-size: calc(24 * var(--u));
  line-height: 1.25;
}

.home strong {
  font-weight: 600;
}

.home h2 {
  display: flex;
  align-items: center;
  gap: calc(14 * var(--u));
  font-family: var(--app-font-display);
  font-size: calc(36 * var(--u));
  line-height: 1.1;
}

.home h2 > :first-child {
  width: calc(46 * var(--u));
  height: calc(46 * var(--u));
  color: color-mix(in oklab, #ffffff var(--t-lift), var(--section));
}

.home button,
.home a {
  color: inherit;
  cursor: pointer;
}

.home button:focus-visible,
.home a:focus-visible {
  outline: 3px solid var(--t-ink);
  outline-offset: 2px;
}

.home-muted,
.home a.home-muted {
  color: var(--t-soft);
}

.home-header {
  flex: none;
  display: flex;
  flex-wrap: wrap;
  gap: calc(24 * var(--u));
}

.home-now {
  position: relative;
  flex: 1 1 auto;
  padding-right: calc(190 * var(--u));
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  align-content: center;
  gap: calc(6 * var(--u)) calc(36 * var(--u));
}

.home-theme {
  position: absolute;
  top: 50%;
  right: calc(24 * var(--u));
  translate: 0 -50%;
}

.home-theme img {
  width: calc(140 * var(--u));
  height: calc(140 * var(--u));
}

.home-clock {
  font-family: var(--app-font-display);
  font-size: calc(124 * var(--u));
  line-height: 1;
  font-variant-numeric: tabular-nums;
}

.home-date {
  font-family: var(--app-font-display);
  font-size: calc(44 * var(--u));
  line-height: 1.1;
}

.home-weather {
  --section: var(--t-weather);
  flex: 1 1 auto;
  display: flex;
  justify-content: center;
  align-items: center;
  gap: calc(24 * var(--u));
  text-align: left;
}

.home-weather-icon {
  width: calc(92 * var(--u));
  height: calc(92 * var(--u));
  color: color-mix(in oklab, #ffffff var(--t-lift), var(--section));
}

.home-temperature {
  font-size: calc(84 * var(--u));
  line-height: 1;
  font-weight: 600;
}

.home-conditions {
  display: flex;
  flex-direction: column;
  font-size: calc(26 * var(--u));
  color: var(--t-soft);
}

.home-conditions strong {
  color: var(--t-ink);
}

.home-weather-setup {
  display: flex;
  align-items: center;
  gap: calc(12 * var(--u));
  min-height: 44px;
  padding: calc(16 * var(--u)) calc(24 * var(--u));
  border-radius: calc(14 * var(--u));
  background: var(--t-tint);
  font-size: calc(26 * var(--u));
  font-weight: 600;
}

.home-body,
.home-main,
.home-side {
  display: flex;
  flex-direction: column;
  gap: calc(28 * var(--u));
  min-width: 0;
}

/* Each section has its own color: a soft wash on the box, full strength on its icon. */
:where(.home-card) {
  --section: var(--t-agenda);
}

.home-card {
  padding: calc(22 * var(--u)) calc(26 * var(--u));
  background: color-mix(in oklab, var(--section) 17%, var(--t-card));
  border-radius: calc(24 * var(--u));
  box-shadow: 0 calc(3 * var(--u)) calc(16 * var(--u)) rgb(0 0 0 / 0.18);
}

.home-timers {
  flex: none;
  display: flex;
  flex-wrap: wrap;
  gap: calc(16 * var(--u));
}

.home-timer {
  --section: var(--t-chores);
  flex: 1;
  min-width: calc(300 * var(--u));
  padding: calc(8 * var(--u)) calc(24 * var(--u)) calc(8 * var(--u)) calc(10 * var(--u));
  display: flex;
  align-items: center;
  gap: calc(18 * var(--u));
  font-size: calc(30 * var(--u));
}

.home-timer-dial {
  width: calc(92 * var(--u));
}

.home-timer-left {
  margin-left: auto;
  font-size: calc(38 * var(--u));
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.home-card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: calc(16 * var(--u));
}

.home-agenda {
  display: flex;
  flex-direction: column;
  gap: calc(14 * var(--u));
}

.home-more {
  min-height: 44px;
  margin-block: calc(-10 * var(--u));
  display: flex;
  align-items: center;
  gap: calc(6 * var(--u));
}

.home button.home-more {
  color: var(--t-soft);
}

.home-events {
  display: flex;
  flex-direction: column;
  gap: calc(4 * var(--u));
}

.home-event {
  width: 100%;
  text-align: left;
  min-height: calc(72 * var(--u));
  padding: 0 calc(20 * var(--u));
  display: flex;
  align-items: center;
  gap: calc(24 * var(--u));
  border-radius: calc(14 * var(--u));
}

.home-event.is-highlighted {
  background: var(--section);
  color: #ffffff;
}

.home-event.is-past {
  color: var(--t-soft);
}

.home-event-time {
  flex: none;
  width: calc(140 * var(--u));
  font-size: calc(26 * var(--u));
}

.home-event-title {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: calc(30 * var(--u));
  font-weight: 600;
}

.is-past .home-event-title {
  font-weight: 400;
}

.home-event-note {
  flex: none;
}

.home-event-people {
  flex: none;
  display: flex;
  justify-content: flex-end;
  gap: calc(6 * var(--u));
}

.home-badge {
  flex: none;
  width: calc(40 * var(--u));
  height: calc(40 * var(--u));
  display: grid;
  place-items: center;
  border-radius: 50%;
  font-size: calc(20 * var(--u));
  font-weight: 600;
}

.home-event-people .home-badge {
  box-shadow: 0 0 0 calc(2 * var(--u)) #ffffff;
}

.home-dot {
  width: calc(20 * var(--u));
  height: calc(20 * var(--u));
  margin-right: calc(10 * var(--u));
  border-radius: 50%;
  box-shadow: 0 0 0 calc(2 * var(--u)) #ffffff;
}

.home-empty {
  flex: 1;
  display: grid;
  place-items: center;
  min-height: calc(120 * var(--u));
  font-size: calc(30 * var(--u));
  color: var(--t-soft);
}

.home a.home-empty {
  color: var(--t-soft);
}

.home-chores {
  --section: var(--t-chores);
}

.home-week {
  --section: var(--t-weather);
  display: flex;
  flex-direction: column;
  gap: calc(14 * var(--u));
}

.home-days {
  flex: 1;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: calc(16 * var(--u));
}

/* Measures a hundred design pixels, for working out how many events fit */
.home-ruler {
  position: absolute;
  width: calc(100 * var(--u));
}

.home-day {
  min-width: 0;
  min-height: calc(260 * var(--u));
  padding: calc(16 * var(--u)) calc(18 * var(--u));
  display: flex;
  flex-direction: column;
  gap: calc(12 * var(--u));
  border-radius: calc(16 * var(--u));
  background: var(--t-card);
  text-align: left;
}

.home-day-header {
  width: 100%;
  min-height: calc(40 * var(--u));
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: calc(6 * var(--u));
  font-size: calc(28 * var(--u));
  white-space: nowrap;
}

.home-day-weather {
  margin-top: calc(-10 * var(--u));
  font-size: calc(21 * var(--u));
  line-height: 1.1;
}

.home-day-icon {
  width: calc(34 * var(--u));
  height: calc(34 * var(--u));
  color: color-mix(in oklab, #ffffff var(--t-lift), var(--section));
}

/* Takes the height left in the box, never the height of its events */
.home-day-events {
  flex: 1 1 0;
  width: 100%;
  min-height: 0;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  gap: calc(10 * var(--u));
}

.home-day-event {
  flex: none;
  min-height: calc(60 * var(--u));
  padding-left: calc(10 * var(--u));
  display: flex;
  flex-direction: column;
  justify-content: center;
  border-left: calc(5 * var(--u)) solid;
  border-radius: calc(4 * var(--u));
  line-height: calc(28 * var(--u));
}

.home-day-title {
  overflow: hidden;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 1;
  line-clamp: 1;
  overflow-wrap: break-word;
  hyphens: auto;
  font-weight: 500;
}

.is-roomy .home-day-title {
  -webkit-line-clamp: 2;
  line-clamp: 2;
}

.home-day-time {
  font-size: calc(20 * var(--u));
}

.home-dinner {
  flex: none;
  position: relative;
  overflow: hidden;
  min-height: calc(252 * var(--u));
  --section: var(--t-dinner);
  padding: calc(28 * var(--u));
  display: flex;
  background: color-mix(in oklab, var(--section) 38%, var(--t-card));
  text-align: left;
}

.home-dinner-text {
  width: calc(330 * var(--u));
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}

.home-dinner-label {
  font-family: var(--app-font-display);
  font-size: calc(32 * var(--u));
}

.home-dinner-title {
  overflow: hidden;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
  line-clamp: 3;
  font-size: calc(36 * var(--u));
  line-height: 1.12;
}

.home-plate {
  position: absolute;
  top: calc(-14 * var(--u));
  right: calc(-44 * var(--u));
  width: calc(280 * var(--u));
  height: calc(280 * var(--u));
}

@media (max-width: 639px) {
  /* Chores are for the shared screen; phones have the Chores page */
  .home-chores {
    display: none;
  }

  /* Beside the clock, clear of the date on the next line */
  .home-theme {
    top: calc(26 * var(--u));
    translate: none;
  }

  .home-theme img {
    width: calc(108 * var(--u));
    height: calc(108 * var(--u));
  }

  .home-now {
    padding-right: calc(26 * var(--u));
  }

  /* Put the lists right after today's events, where they are quick to reach */
  .home-main,
  .home-side {
    display: contents;
  }

  .home-lists {
    order: 1;
  }

  .home-dinner-text {
    width: calc(100% - 215 * var(--u));
  }

  .home-dinner {
    order: 2;
  }

  .home-week {
    order: 3;
  }

  .home-event {
    flex-wrap: wrap;
    align-content: center;
    gap: calc(4 * var(--u)) calc(14 * var(--u));
    padding: calc(10 * var(--u));
  }

  .home-event-time {
    width: calc(124 * var(--u));
  }

  .home-event-title {
    white-space: normal;
  }

  .home-event-note {
    display: none;
  }

  .is-highlighted .home-event-note {
    display: block;
    order: 1;
    width: 100%;
    padding-left: calc(138 * var(--u));
  }
}

@media (min-width: 1100px) and (min-height: 600px) and (orientation: landscape) {
  .home {
    --u: min(calc(100vw / 1920), calc(100dvh / 1080));
    height: calc(100dvh - var(--app-nav-offset, 0px));
    min-height: 0;
    padding: calc(28 * var(--u));
  }

  .home-header {
    height: calc(180 * var(--u));
    flex-wrap: nowrap;
  }

  .home-weather {
    flex: none;
    min-width: calc(600 * var(--u));
  }

  .home-body {
    flex: 1;
    min-height: 0;
    flex-direction: row;
  }

  .home-main {
    flex: 1;
  }

  .home-side {
    flex: none;
    width: calc(600 * var(--u));
  }

  .home-lists {
    flex: 1;
    min-height: 0;
  }

  /* Today is only as tall as its events, so a quiet day leaves more room for the days ahead */
  .home-agenda {
    flex: 0 1 auto;
    min-height: 0;
  }

  .home-empty {
    min-height: calc(64 * var(--u));
  }

  .home-events {
    min-height: 0;
    overflow-y: auto;
  }

  .home-week {
    flex: 1 0 calc(232 * var(--u));
    padding-block: calc(14 * var(--u));
  }

  .home-chores {
    padding-block: calc(16 * var(--u));
  }

  .home-week h2 {
    display: none;
  }

  .home-event {
    min-height: calc(60 * var(--u));
  }

  .home-days {
    grid-template-columns: repeat(5, minmax(0, 1fr));
  }

  .home-day {
    min-height: 0;
  }

  .home-event-people {
    min-width: calc(176 * var(--u));
  }
}

/* Upright wall displays and tablets: one column, everything on screen without scrolling */
@media (min-width: 700px) and (min-height: 1000px) and (orientation: portrait) {
  .home {
    --u: min(calc(100vw / 1080), calc((100dvh - var(--app-nav-offset, 0px)) / 1816));
    height: calc(100dvh - var(--app-nav-offset, 0px));
    min-height: 0;
    padding: calc(24 * var(--u));
    gap: calc(20 * var(--u));
  }

  .home-header {
    height: calc(210 * var(--u));
    flex-wrap: nowrap;
    gap: calc(20 * var(--u));
  }

  .home-now {
    flex-direction: column;
    flex-wrap: nowrap;
    align-items: flex-start;
    justify-content: center;
  }

  .home-date {
    font-size: calc(38 * var(--u));
  }

  .home-weather {
    flex: none;
    width: calc(430 * var(--u));
    flex-wrap: wrap;
    align-content: center;
    gap: calc(4 * var(--u)) calc(20 * var(--u));
  }

  .home-conditions {
    width: 100%;
    text-align: center;
  }

  .home-body {
    flex: 1;
    min-height: 0;
    gap: calc(20 * var(--u));
  }

  .home-main,
  .home-side {
    display: contents;
  }

  /* Today is as tall as its events; the days ahead and the lists share whatever is left */
  .home-agenda {
    flex: none;
  }

  .home-lists {
    flex: 1 1 calc(300 * var(--u));
    min-height: 0;
  }

  .home-events {
    min-height: 0;
    overflow-y: auto;
  }

  .home-event {
    min-height: calc(58 * var(--u));
  }

  .home-week {
    flex: 1 0 calc(236 * var(--u));
    padding-block: calc(16 * var(--u));
  }

  .home-week h2 {
    display: none;
  }

  .home-days {
    grid-template-columns: repeat(5, minmax(0, 1fr));
  }

  .home-day {
    min-height: 0;
  }

  .home-dinner {
    min-height: calc(150 * var(--u));
    padding: calc(18 * var(--u)) calc(26 * var(--u));
  }

  .home-dinner-text {
    width: calc(760 * var(--u));
  }
}
</style>
