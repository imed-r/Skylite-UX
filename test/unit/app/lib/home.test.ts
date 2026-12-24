import { afterEach, beforeEach, describe, expect, it } from "vitest";

import type { CalendarEvent } from "~/types/calendar";
import type { ShoppingListItem, TodoWithOrder } from "~/types/database";

import {
  buildAgenda,
  buildDayPlan,
  formatCountdown,
  formatEventWhen,
  formatHomeClock,
  formatWallTime,
  isEventOnDay,
  readableTextColor,
  selectHomeTodos,
  sortShoppingItems,
  trimAgenda,
} from "~/lib/home";
import { setBrowserTimezone, setTimezoneRegistered } from "~/types/global";

// 3:42 PM on Tuesday, December 22 in New York.
const now = new Date("2026-12-22T20:42:00Z");

function event(title: string, start: string, end: string, extra: Partial<CalendarEvent> = {}): CalendarEvent {
  return { id: title, title, start: new Date(start), end: new Date(end), ...extra };
}

function todo(id: string, extra: Partial<TodoWithOrder> = {}) {
  return { id, title: id, completed: false, dueDate: null, order: 0, updatedAt: now, ...extra } as TodoWithOrder;
}

beforeEach(() => {
  setBrowserTimezone("America/New_York");
  setTimezoneRegistered(true);
});

afterEach(() => {
  setTimezoneRegistered(false);
});

const allDay = event("Break", "2026-12-22T00:00:00Z", "2026-12-23T00:00:00Z", { allDay: true });
const dentist = event("Dentist", "2026-12-22T14:00:00Z", "2026-12-22T15:00:00Z");
const work = event("Work", "2026-12-22T14:00:00Z", "2026-12-22T22:00:00Z");
const swim = event("Swim", "2026-12-22T21:30:00Z", "2026-12-22T22:30:00Z");
const late = event("Late call", "2026-12-23T01:00:00Z", "2026-12-23T02:00:00Z");

describe("isEventOnDay", () => {
  it("uses the app timezone for timed events", () => {
    expect(isEventOnDay(late, now)).toBe(true);
    expect(isEventOnDay(late, new Date("2026-12-23T17:00:00Z"))).toBe(false);
  });

  it("does not carry an event ending at midnight into the next day", () => {
    const party = event("Party", "2026-12-23T01:00:00Z", "2026-12-23T05:00:00Z");
    expect(isEventOnDay(party, new Date("2026-12-23T17:00:00Z"))).toBe(false);
  });

  it("treats all-day end dates as exclusive", () => {
    expect(isEventOnDay(allDay, now)).toBe(true);
    expect(isEventOnDay(allDay, new Date("2026-12-23T17:00:00Z"))).toBe(false);
    expect(isEventOnDay(allDay, new Date("2026-12-21T17:00:00Z"))).toBe(false);
  });
});

describe("buildAgenda", () => {
  it("highlights the next event, not the one under way", () => {
    const agenda = buildAgenda([late, swim, work, dentist, allDay], now);
    expect(agenda.map(item => [item.event.title, item.time, item.note, item.highlighted])).toEqual([
      ["Break", "All day", "", false],
      ["Work", "9:00 AM", "Now", false],
      ["Dentist", "9:00 AM", "Done", false],
      ["Swim", "4:30 PM", "In 48 minutes", true],
      ["Late call", "8:00 PM", "", false],
    ]);
  });

  it("highlights the current event when nothing follows", () => {
    expect(buildAgenda([work], now)[0]?.highlighted).toBe(true);
  });

  it("drops finished events first when trimming", () => {
    const { visible, hidden } = trimAgenda(buildAgenda([dentist, swim, late], now), 2);
    expect(visible.map(item => item.event.title)).toEqual(["Swim", "Late call"]);
    expect(hidden).toBe(1);
  });
});

describe("labels", () => {
  it("formats times", () => {
    expect(formatHomeClock(now)).toBe("3:42");
    expect(formatWallTime("18:00")).toBe("6 PM");
    expect(formatWallTime("00:30")).toBe("12:30 AM");
    expect(formatCountdown(new Date("2026-12-22T20:43:00Z"), now)).toBe("In 1 minute");
    expect(formatCountdown(new Date("2026-12-22T22:42:00Z"), now)).toBe("In 2 hours");
    expect(formatCountdown(new Date("2026-12-22T21:57:00Z"), now)).toBe("In 1 hr 15 min");
  });

  it("lists a day's events with short times", () => {
    expect(buildDayPlan([swim, allDay], now).map(item => [item.event.title, item.time]))
      .toEqual([["Break", "All day"], ["Swim", "4:30 PM"]]);
    expect(buildDayPlan([], now)).toEqual([]);
  });

  it("spells out when an event is", () => {
    const at = (start: string, end: string, isAllDay = false) =>
      formatEventWhen({ ...swim, start: new Date(start), end: new Date(end), allDay: isAllDay });
    expect(at("2026-12-22T21:30:00Z", "2026-12-22T22:00:00Z")).toBe("Tuesday, December 22, 4:30 PM to 5 PM");
    expect(at("2026-12-23T03:00:00Z", "2026-12-23T06:00:00Z"))
      .toBe("Tuesday, December 22, 10 PM to Wednesday, December 23, 1 AM");
    expect(at("2026-12-22T21:30:00Z", "2026-12-22T21:30:00Z")).toBe("Tuesday, December 22, 4:30 PM");
    expect(at("2026-12-25T00:00:00Z", "2026-12-26T00:00:00Z", true)).toBe("Friday, December 25, all day");
    expect(at("2026-12-24T00:00:00Z", "2026-12-27T00:00:00Z", true))
      .toBe("Thursday, December 24 to Saturday, December 26");
  });

  it("picks readable badge text", () => {
    expect(readableTextColor("#0e7490")).toBe("#ffffff");
    expect(readableTextColor("#ff0")).toBe("#000000");
  });
});

describe("selectHomeTodos", () => {
  it("shows due and undated to-dos and hides future or previously finished ones", () => {
    const result = selectHomeTodos([
      todo("undated"),
      todo("today", { dueDate: new Date("2026-12-22T05:00:00Z") }),
      todo("overdue", { dueDate: new Date("2026-12-20T05:00:00Z") }),
      todo("tomorrow", { dueDate: new Date("2026-12-23T05:00:00Z") }),
      todo("done", { completed: true }),
      todo("done-yesterday", { completed: true, updatedAt: new Date("2026-12-21T20:00:00Z") }),
    ], now);
    expect(result.visible.map(item => item.id)).toEqual(["overdue", "today", "undated", "done"]);
    expect(result.remaining).toBe(3);
  });

  it("keeps checked shopping items at the end", () => {
    const item = (id: string, order: number, checked = false) => ({ id, order, checked }) as ShoppingListItem;
    expect(sortShoppingItems([item("milk", 2), item("eggs", 0, true), item("bread", 1)]).map(i => i.id))
      .toEqual(["bread", "milk", "eggs"]);
  });
});
