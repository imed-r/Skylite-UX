<script setup lang="ts">
import type { CalendarEvent } from "~/types/calendar";
import type { HomeDinner, HomeWeatherDay } from "~/types/home";

import { describeDinner } from "~/composables/useDinners";
import { useTodos } from "~/composables/useTodos";
import { useUsers } from "~/composables/useUsers";
import { formatAppInstant, isSameAppDay } from "~/lib/appTimezone";
import { buildDayPlan, describeWeather, formatEventWhen, getUserBadge, toPlainText } from "~/lib/home";

/** Shows a whole day, or one event; an event opened from a day can go back to it. */
const props = defineProps<{
  day?: Date;
  event?: CalendarEvent;
  events: readonly CalendarEvent[];
  forecast?: HomeWeatherDay;
  dinner?: HomeDinner;
}>();

const emit = defineEmits<{ (e: "close"): void }>();

const { users } = useUsers();
const { todos } = useTodos();

const selected = ref(props.event);

const title = computed(() => selected.value?.title
  ?? (props.day ? formatAppInstant(props.day, { weekday: "long", month: "long", day: "numeric" }, "en-US") : ""));
const plan = computed(() => props.day ? buildDayPlan(props.events, props.day) : []);
const weather = computed(() =>
  props.forecast ? { ...props.forecast, ...describeWeather(props.forecast.code) } : null);
const tasks = computed(() => todos.value.filter(todo =>
  !todo.completed && todo.dueDate && props.day && isSameAppDay(new Date(todo.dueDate), props.day)));
const calendars = computed(() => [...new Set(
  selected.value?.sourceCalendars?.map(source => source.calendarName || source.integrationName || "").filter(Boolean),
)].join(", "));
const notes = computed(() => selected.value?.description ? toPlainText(selected.value.description) : "");

function getPeople(event: CalendarEvent) {
  return event.users?.map(user => getUserBadge(user, users.value)) ?? [];
}

function handleOpenChange(open: boolean) {
  if (!open)
    emit("close");
}
</script>

<template>
  <UModal
    :open="true"
    :title="title"
    :description="selected ? 'Event details' : 'Everything planned for this day'"
    :ui="{ content: 'max-w-2xl', overlay: 'z-[100]', title: 'text-2xl', description: 'sr-only' }"
    class="z-[101]"
    @update:open="handleOpenChange"
  >
    <template #body>
      <div v-if="selected" class="flex flex-col gap-4 text-lg">
        <p class="details-row">
          <UIcon name="i-lucide-clock" class="details-icon" />
          {{ formatEventWhen(selected) }}
        </p>
        <p v-if="selected.location" class="details-row">
          <UIcon name="i-lucide-map-pin" class="details-icon" />
          {{ selected.location }}
        </p>
        <div v-if="getPeople(selected).length" class="details-row">
          <UIcon name="i-lucide-users" class="details-icon" />
          <span class="flex flex-wrap gap-2">
            <span
              v-for="person in getPeople(selected)"
              :key="person.id"
              class="rounded-full px-3 py-0.5"
              :style="person.style"
            >{{ person.name }}</span>
          </span>
        </div>
        <p v-if="calendars" class="details-row">
          <UIcon name="i-lucide-calendar" class="details-icon" />
          {{ calendars }}
        </p>
        <p v-if="notes" class="details-row whitespace-pre-line">
          <UIcon name="i-lucide-text" class="details-icon" />
          <span class="min-w-0 break-words">{{ notes }}</span>
        </p>
        <UButton
          v-if="day"
          class="self-start"
          color="neutral"
          variant="soft"
          icon="i-lucide-arrow-left"
          size="xl"
          @click="selected = undefined"
        >
          Back to the day
        </UButton>
      </div>

      <div v-else class="flex flex-col gap-4 text-lg">
        <p v-if="weather" class="details-row">
          <UIcon :name="weather.icon" class="details-icon" />
          {{ weather.label }}, high {{ weather.high }}°, low {{ weather.low }}°
        </p>
        <p v-if="dinner" class="details-row">
          <UIcon name="i-lucide-utensils" class="details-icon" />
          <span>
            <strong class="font-semibold">{{ dinner.title }}</strong>
            <span class="block text-base text-muted">{{ describeDinner(dinner) }}</span>
          </span>
        </p>
        <ul v-if="plan.length" class="flex flex-col gap-2">
          <li v-for="item in plan" :key="item.event.id">
            <button
              type="button"
              class="flex min-h-14 w-full items-center gap-4 rounded-xl bg-elevated px-4 py-2 text-left cursor-pointer focus-visible:outline-3 focus-visible:outline-primary"
              @click="selected = item.event"
            >
              <span class="w-28 shrink-0 text-muted">{{ item.time }}</span>
              <span class="min-w-0 flex-1">
                <strong class="block font-semibold break-words">{{ item.event.title }}</strong>
                <span v-if="item.event.location" class="block truncate text-base text-muted">{{ item.event.location }}</span>
              </span>
              <span
                v-for="person in getPeople(item.event)"
                :key="person.id"
                role="img"
                class="grid size-9 shrink-0 place-items-center rounded-full text-base font-semibold"
                :aria-label="person.name"
                :style="person.style"
              >{{ person.letter }}</span>
              <UIcon name="i-lucide-chevron-right" class="size-5 shrink-0 text-muted" />
            </button>
          </li>
        </ul>
        <p v-else class="py-4 text-center text-muted">
          Nothing on the calendar
        </p>
        <div v-if="tasks.length">
          <h3 class="mb-1 font-semibold">
            Tasks due
          </h3>
          <ul>
            <li
              v-for="task in tasks"
              :key="task.id"
              class="details-row"
            >
              <UIcon name="i-lucide-square" class="details-icon" />
              {{ task.title }}
            </li>
          </ul>
        </div>
      </div>
    </template>
  </UModal>
</template>

<style scoped>
.details-row {
  display: flex;
  gap: 0.75rem;
}

.details-icon {
  flex: none;
  width: 1.4em;
  height: 1.4em;
  color: var(--t-accent);
}
</style>
