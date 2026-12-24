import type { CalendarEvent } from "~/types/calendar";
import type { ShoppingListItem, TodoWithOrder, User } from "~/types/database";

import {
  addAppDays,
  appDayUtcOrdinal,
  endOfAppCalendarDay,
  formatAppInstant,
  fromAppCalendarDate,
  isSameAppDay,
  toAppCalendarDate,
  utcDayOrdinal,
} from "~/lib/appTimezone";

const LOCALE = "en-US";
const MINUTE_MS = 60_000;

export type HomeAgendaState = "past" | "now" | "next" | "upcoming";

export type HomeAgendaItem = {
  event: CalendarEvent;
  time: string;
  note: string;
  state: HomeAgendaState;
  highlighted: boolean;
};

export type HomeDayPlanItem = { event: CalendarEvent; time: string };

type WeatherCondition = { label: string; icon: string };

export function describeWeather(code: number, isDay = true): WeatherCondition {
  if (code === 0)
    return { label: isDay ? "Sunny" : "Clear", icon: isDay ? "i-lucide-sun" : "i-lucide-moon" };
  if (code <= 2)
    return { label: "Partly cloudy", icon: isDay ? "i-lucide-cloud-sun" : "i-lucide-cloud-moon" };
  if (code === 3)
    return { label: "Cloudy", icon: "i-lucide-cloud" };
  if (code === 45 || code === 48)
    return { label: "Fog", icon: "i-lucide-cloud-fog" };
  if (code >= 51 && code <= 57)
    return { label: "Drizzle", icon: "i-lucide-cloud-drizzle" };
  if (code === 61 || code === 80)
    return { label: "Light rain", icon: "i-lucide-cloud-rain" };
  if (code === 65 || code === 82)
    return { label: "Heavy rain", icon: "i-lucide-cloud-rain-wind" };
  if (code === 66 || code === 67)
    return { label: "Freezing rain", icon: "i-lucide-cloud-hail" };
  if ((code >= 63 && code <= 64) || code === 81)
    return { label: "Rain", icon: "i-lucide-cloud-rain" };
  if (code === 71 || code === 77 || code === 85)
    return { label: "Light snow", icon: "i-lucide-cloud-snow" };
  if (code === 75 || code === 86)
    return { label: "Heavy snow", icon: "i-lucide-cloud-snow" };
  if (code === 73)
    return { label: "Snow", icon: "i-lucide-cloud-snow" };
  if (code >= 95)
    return { label: "Thunderstorms", icon: "i-lucide-cloud-lightning" };
  return { label: "Cloudy", icon: "i-lucide-cloud" };
}

export function formatHomeTime(instant: Date) {
  return formatAppInstant(instant, { hour: "numeric", minute: "2-digit", hour12: true }, LOCALE);
}

/** "3 PM" on the hour, "3:30 PM" otherwise. */
export function formatHomeShortTime(instant: Date) {
  return formatHomeTime(instant).replace(":00", "");
}

export function formatHomeClock(instant: Date) {
  return formatHomeTime(instant).replace(/\s?[AP]M$/i, "");
}

/** Turns a local "18:00" into "6 PM". */
export function formatWallTime(value: string) {
  const [hour = 0, minute = 0] = value.split(":").map(Number);
  const suffix = hour >= 12 ? "PM" : "AM";
  const minutes = minute ? `:${String(minute).padStart(2, "0")}` : "";
  return `${hour % 12 || 12}${minutes} ${suffix}`;
}

export function formatCountdown(start: Date, now: Date) {
  const minutes = Math.max(1, Math.ceil((start.getTime() - now.getTime()) / MINUTE_MS));
  if (minutes < 60)
    return `In ${minutes} ${minutes === 1 ? "minute" : "minutes"}`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours >= 3 || rest === 0)
    return `In ${hours} ${hours === 1 ? "hour" : "hours"}`;
  return `In ${hours} hr ${rest} min`;
}

export function isEventOnDay(event: CalendarEvent, day: Date) {
  const start = new Date(event.start);
  const end = new Date(event.end);
  if (event.allDay) {
    const cell = appDayUtcOrdinal(day);
    const first = utcDayOrdinal(start);
    return cell === first || (cell > first && cell < utcDayOrdinal(end));
  }
  const date = toAppCalendarDate(day);
  const dayStart = fromAppCalendarDate(date);
  const dayEnd = fromAppCalendarDate(addAppDays(date, 1));
  return start < dayEnd && (end > dayStart || start >= dayStart);
}

function coversDay(event: CalendarEvent, day: Date) {
  if (event.allDay)
    return true;
  const date = toAppCalendarDate(day);
  return new Date(event.start) <= fromAppCalendarDate(date)
    && new Date(event.end) >= fromAppCalendarDate(addAppDays(date, 1));
}

function getDayEvents(events: readonly CalendarEvent[], day: Date) {
  return events
    .filter(event => isEventOnDay(event, day))
    .sort((a, b) =>
      Number(coversDay(b, day)) - Number(coversDay(a, day))
      || new Date(a.start).getTime() - new Date(b.start).getTime(),
    );
}

export function buildAgenda(events: readonly CalendarEvent[], now: Date): HomeAgendaItem[] {
  let nextFound = false;
  const items = getDayEvents(events, now).map((event): HomeAgendaItem => {
    const start = new Date(event.start);
    const end = new Date(event.end);
    if (coversDay(event, now))
      return { event, time: "All day", note: "", state: "upcoming", highlighted: false };

    const time = isSameAppDay(start, now) ? formatHomeTime(start) : `Until ${formatHomeShortTime(end)}`;
    if (start > now) {
      const isNext = !nextFound;
      nextFound = true;
      return {
        event,
        time,
        note: isNext ? formatCountdown(start, now) : "",
        state: isNext ? "next" : "upcoming",
        highlighted: isNext,
      };
    }
    if (end > now)
      return { event, time, note: "Now", state: "now", highlighted: false };
    return { event, time, note: "Done", state: "past", highlighted: false };
  });

  if (!nextFound) {
    const current = items.find(item => item.state === "now");
    if (current)
      current.highlighted = true;
  }
  return items;
}

/** Keeps the list to `limit` rows, dropping finished events before anything still to come. */
export function trimAgenda(items: readonly HomeAgendaItem[], limit: number) {
  const surplus = Math.max(0, items.length - limit);
  let pastToDrop = surplus;
  const kept = items.filter((item) => {
    if (item.state !== "past" || pastToDrop === 0)
      return true;
    pastToDrop -= 1;
    return false;
  });
  return { visible: kept.slice(0, limit), hidden: surplus };
}

/** Everything on a day in order, with the short time to show beside it. */
export function buildDayPlan(events: readonly CalendarEvent[], day: Date): HomeDayPlanItem[] {
  return getDayEvents(events, day).map((event) => {
    if (coversDay(event, day))
      return { event, time: "All day" };
    const start = new Date(event.start);
    return {
      event,
      time: isSameAppDay(start, day)
        ? formatHomeShortTime(start)
        : `Until ${formatHomeShortTime(new Date(event.end))}`,
    };
  });
}

/** "Tuesday, December 22, 3 PM to 4 PM", naming both days when an event runs past midnight. */
export function formatEventWhen(event: CalendarEvent) {
  const start = new Date(event.start);
  const end = new Date(event.end);
  const options = { weekday: "long", month: "long", day: "numeric" } as const;
  if (event.allDay) {
    // All-day dates are stored at midnight UTC, and the end is the day after the last one.
    const format = (date: Date) => date.toLocaleDateString(LOCALE, { ...options, timeZone: "UTC" });
    const last = new Date(end.getTime() - 24 * 60 * MINUTE_MS);
    return utcDayOrdinal(last) > utcDayOrdinal(start)
      ? `${format(start)} to ${format(last)}`
      : `${format(start)}, all day`;
  }
  const from = `${formatAppInstant(start, options, LOCALE)}, ${formatHomeShortTime(start)}`;
  if (end <= start)
    return from;
  return isSameAppDay(start, end)
    ? `${from} to ${formatHomeShortTime(end)}`
    : `${from} to ${formatAppInstant(end, options, LOCALE)}, ${formatHomeShortTime(end)}`;
}

/** Google sends event notes as HTML; this keeps only the words and line breaks. */
export function toPlainText(html: string) {
  const spaced = html.replace(/<br\s*\/?>|<\/(?:p|div|li)>/gi, "\n");
  const text = new DOMParser().parseFromString(spaced.replace(/\n/g, "\u2028"), "text/html").body.textContent ?? "";
  return text.replace(/\u2028/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

/** Today's to-dos: anything due by today or undated, then what was finished today. */
export function selectHomeTodos(todos: readonly TodoWithOrder[], now: Date) {
  const due = (todo: TodoWithOrder) =>
    todo.dueDate ? new Date(todo.dueDate).getTime() : Number.POSITIVE_INFINITY;
  const compare = (a: TodoWithOrder, b: TodoWithOrder) => {
    const [left, right] = [due(a), due(b)];
    return (left === right ? 0 : left - right) || a.order - b.order || a.id.localeCompare(b.id);
  };
  const open = todos
    .filter(todo => !todo.completed && (!todo.dueDate || new Date(todo.dueDate) <= endOfAppCalendarDay(now)))
    .sort(compare);
  const done = todos
    .filter(todo => todo.completed && isSameAppDay(new Date(todo.updatedAt), now))
    .sort(compare);
  return { visible: [...open, ...done], remaining: open.length };
}

/** Keeps a list in its own order, with checked items at the end. */
export function sortShoppingItems(items: readonly ShoppingListItem[]) {
  return [...items].sort((a, b) =>
    Number(a.checked) - Number(b.checked) || (a.order || 0) - (b.order || 0));
}

const FALLBACK_COLOR = "#0e7490";

export function getUserBadge(
  user: { id: string; name: string },
  users: readonly Pick<User, "id" | "color">[] | null | undefined,
) {
  const color = users?.find(item => item.id === user.id)?.color || FALLBACK_COLOR;
  return {
    id: user.id,
    name: user.name,
    letter: user.name.trim().charAt(0).toUpperCase(),
    style: { background: color, color: readableTextColor(color) },
  };
}

/** Black or white, whichever reads better on the given hex color. */
export function readableTextColor(hex: string) {
  const match = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex);
  if (!match)
    return "#ffffff";
  const digits = match[1]!.length === 3 ? [...match[1]!].map(c => c + c).join("") : match[1]!;
  const [r, g, b] = [0, 2, 4].map((offset) => {
    const channel = Number.parseInt(digits.slice(offset, offset + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return 1.05 / (luminance + 0.05) >= (luminance + 0.05) / 0.05 ? "#ffffff" : "#000000";
}
