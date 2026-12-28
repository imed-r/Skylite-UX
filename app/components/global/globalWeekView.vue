<script setup lang="ts">
import type { ComponentPublicInstance } from "vue";

import { useElementSize } from "@vueuse/core";

import type { CalendarEvent, CalendarEventSlots } from "~/types/calendar";

import { useCalendar } from "~/composables/useCalendar";
import { useStableDate } from "~/composables/useStableDate";
import { formatAppDateKey, formatAppDayNumeric, formatAppWeekdayShort } from "~/lib/appTimezone";

const props = withDefaults(defineProps<{
  events: CalendarEvent[];
  startDate?: Date;
  eventHeight?: number;
  emptyLabel?: string;
}>(), {
  emptyLabel: "No events",
});

const emit = defineEmits<{
  (e: "eventCreate", date: Date): void;
  (e: "eventClick", event: CalendarEvent, mouseEvent: MouseEvent): void;
}>();

const slots = defineSlots<CalendarEventSlots<MouseEvent>>();

const EVENT_GAP = 4;
const MORE_BUTTON_HEIGHT = 24;

const { getStableDate } = useStableDate();
const { isPortrait, isPhone, isWideLandscape, isWallScreen } = useAppLayout();
const {
  isToday,
  getAllEventsForDay,
  handleEventClick: _handleEventClick,
  getLocalWeekDays,
  computedEventHeight: getEventHeight,
} = useCalendar();

const sampleList = ref<HTMLElement | null>(null);
const { height: listHeight } = useElementSize(sampleList);

/** One table of seven days: side by side on a wide screen, otherwise one under the other. */
const isColumns = computed(() => isWideLandscape.value);
/** Small screens scroll through the week; the rest show all of it at once. */
const isFitted = computed(() => isColumns.value || (isPortrait.value && !isPhone.value));
const gridClass = computed(() => {
  if (isColumns.value)
    return "h-full grid-cols-7 grid-rows-1";
  return isFitted.value ? "h-full grid-cols-1 grid-rows-7" : "grid-cols-1";
});
// Rows are wide enough for two events side by side, except on a phone.
const eventColumns = computed(() => isColumns.value || isPhone.value ? 1 : 2);
const itemHeight = computed(() =>
  Math.round(getEventHeight("week", props.eventHeight) * (isWallScreen.value ? 1.25 : 1)));
const weekDays = computed(() => getLocalWeekDays(props.startDate || getStableDate()));
const eventsByDay = computed(() => new Map(
  weekDays.value.map(day => [formatAppDateKey(day), getAllEventsForDay(props.events, day)]),
));

function setSampleList(el: Element | ComponentPublicInstance | null, index: number) {
  if (index === 0)
    sampleList.value = el instanceof HTMLElement ? el : null;
}

function getDayEvents(day: Date): CalendarEvent[] {
  return eventsByDay.value.get(formatAppDateKey(day)) ?? [];
}

function getVisibleEvents(day: Date) {
  const dayEvents = getDayEvents(day);
  if (!isFitted.value || listHeight.value === 0)
    return dayEvents;
  const slotHeight = itemHeight.value + EVENT_GAP;
  const columns = eventColumns.value;
  if (Math.ceil(dayEvents.length / columns) * slotHeight - EVENT_GAP <= listHeight.value)
    return dayEvents;
  const count = Math.floor((listHeight.value - MORE_BUTTON_HEIGHT) / slotHeight) * columns;
  return dayEvents.slice(0, Math.max(0, count));
}

function handleEventClick(event: CalendarEvent, e: MouseEvent) {
  _handleEventClick(event, e, emit);
}
</script>

<template>
  <div class="w-full h-full">
    <div class="grid border-t border-l border-default" :class="gridClass">
      <div
        v-for="(day, index) in weekDays"
        :key="day.toISOString()"
        class="flex min-w-0 border-r border-b border-default"
        :class="[
          isColumns ? 'flex-col' : 'flex-row',
          isFitted ? 'min-h-0' : 'min-h-20',
          isToday(day) ? 'bg-elevated' : 'bg-muted/25',
        ]"
      >
        <div
          class="flex shrink-0 items-center gap-1 border-default p-2"
          :class="isColumns ? 'justify-between border-b' : 'w-16 flex-col justify-center border-r sm:w-24'"
        >
          <div class="flex items-center gap-1.5" :class="{ 'flex-col': !isColumns }">
            <div class="font-medium text-muted" :class="isFitted ? 'text-lg' : 'text-sm'">
              {{ formatAppWeekdayShort(day) }}
            </div>
            <div
              class="inline-flex items-center justify-center rounded-full font-semibold"
              :class="[
                isFitted ? 'size-11 text-2xl' : 'size-8 text-base',
                isToday(day) ? 'bg-primary text-inverted' : 'text-muted',
              ]"
            >
              {{ formatAppDayNumeric(day) }}
            </div>
          </div>
          <slot name="day-header" :day="day" />
        </div>
        <div
          :ref="(el) => setSampleList(el, index)"
          class="min-h-0 min-w-0 flex-1 overflow-y-auto px-2 py-1 gap-1"
          :class="eventColumns === 2 && getDayEvents(day).length
            ? 'grid grid-cols-2 content-start'
            : 'flex flex-col'"
        >
          <div
            v-for="event in getVisibleEvents(day)"
            :key="event.id"
            class="min-w-0 shrink-0 rounded"
            :style="{ height: `${itemHeight}px` }"
          >
            <slot
              name="event"
              :event="event"
              view="week"
              :compact="false"
              :current-day="day"
              :on-click="(e: MouseEvent) => handleEventClick(event, e)"
            >
              <CalendarEventItem
                :event="event"
                view="week"
                :current-day="day"
                class="rounded h-full justify-center"
                @click="(e) => handleEventClick(event, e)"
              />
            </slot>
          </div>
          <CalendarMoreEventsPopover
            v-if="getVisibleEvents(day).length < getDayEvents(day).length"
            :day="day"
            :events="getDayEvents(day)"
            :hidden-count="getDayEvents(day).length - getVisibleEvents(day).length"
            view="week"
            :button-height="MORE_BUTTON_HEIGHT"
            @event-click="handleEventClick"
          >
            <template v-if="slots.event" #event="slotProps">
              <slot name="event" v-bind="slotProps" />
            </template>
          </CalendarMoreEventsPopover>
          <p
            v-if="!getDayEvents(day).length"
            class="flex flex-1 items-center justify-center text-center text-muted"
          >
            {{ isToday(day) ? `${emptyLabel} today` : emptyLabel }}
          </p>
        </div>
      </div>
    </div>
  </div>
</template>
