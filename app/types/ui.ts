import { CalendarDateTime, fromDate } from "@internationalized/date";
import { endOfDay, endOfMonth, endOfWeek } from "date-fns";

import type { KeyboardMode } from "~/lib/keyboard";
import type { Priority, ShoppingList, TodoList } from "~/types/database";
import type { MealEntryType } from "~/types/integrations";

export type ConnectionTestResult = {
  success: boolean;
  message?: string;
  error?: string;
  isLoading?: boolean;
} | null;

export type ShoppingListWithIntegration = ShoppingList & {
  source: "native" | "integration";
  integrationId?: string;
  integrationName?: string;
  integrationIcon?: string | null;
  hiddenItemCount?: number;
};

export type TodoListWithIntegration = TodoList & {
  source: "native" | "integration";
  integrationId?: string;
  integrationName?: string;
  integrationIcon?: string | null;
  hiddenItemCount?: number;
};

export type AnyListWithIntegration
  = | ShoppingListWithIntegration
    | TodoListWithIntegration;

export type ToggleEvent = {
  itemId: string;
  checked: boolean;
};

export type ReorderDirectionEvent = {
  itemId: string;
  direction: "up" | "down";
};

export type DialogField = {
  key: string;
  label: string;
  type: "text" | "number" | "textarea";
  placeholder?: string;
  min?: number;
  required?: boolean;
  disabled?: boolean;
  canEdit: boolean;
};

export type IntegrationSettingsField = {
  key: string;
  label: string;
  type: "text" | "password" | "url" | "color" | "boolean";
  placeholder?: string;
  required?: boolean;
  description?: string;
};

export type ToastType = "error" | "warning" | "success" | "info";

export type GlobalFloatingActionButtonProps = {
  icon?: string;
  label?: string;
  color?: "primary" | "secondary" | "success" | "warning" | "error";
  size?: "sm" | "md" | "lg";
  position?: "bottom-right" | "bottom-left" | "top-right" | "top-left";
  disabled?: boolean;
};

const SYSTEM_FONT_STACK = "ui-sans-serif, system-ui, sans-serif";
const DEFAULT_FONT_STACK = `"Figtree", ${SYSTEM_FONT_STACK}`;

const FONT_PREFERENCES = [
  { value: "system", label: "Default (Figtree)", stack: DEFAULT_FONT_STACK },
  {
    value: "inclusiveSans",
    label: "Inclusive Sans",
    stack: `"Inclusive Sans", ${SYSTEM_FONT_STACK}`,
  },
  {
    value: "notoSans",
    label: "Noto Sans",
    stack: `"Noto Sans", ${SYSTEM_FONT_STACK}`,
  },
  {
    value: "ebGaramond",
    label: "EB Garamond",
    stack: `"EB Garamond", ${SYSTEM_FONT_STACK}`,
  },
  {
    value: "ibmPlexMono",
    label: "IBM Plex Mono",
    stack: `"IBM Plex Mono", ${SYSTEM_FONT_STACK}`,
  },
  {
    value: "ovo",
    label: "Ovo",
    stack: `"Ovo", ${SYSTEM_FONT_STACK}`,
  },
  {
    value: "handlee",
    label: "Handlee",
    stack: `"Handlee", ${SYSTEM_FONT_STACK}`,
  },
] as const;

export type FontPreference = (typeof FONT_PREFERENCES)[number]["value"];

export type TodoSortMode = "date" | "priority" | "alpha";

export type TodoDueRange = "all" | "day" | "week" | "month";

export type NavigationLayout = "auto" | "sidebar" | "dock";

export type CalendarMealsDisplay = "off" | "event" | "icon";

export type ResolvedNavigation = "sidebar" | "dock";

type NavigationItem = {
  path: string;
  label: string;
  /** One word shown under the icon on larger screens */
  shortLabel: string;
  icon: string;
};

type MealEntryTypeOption = {
  label: string;
  icon: string;
  accentClass: string;
  iconClass: string;
};

/** "auto" is dark from sunset to sunrise at home; "system" copies the device. */
export type ColorModePreference = "light" | "dark" | "auto" | "system";

export type ClientPreferences = {
  colorMode?: ColorModePreference;
  /** Minutes without a touch before returning to the home page; 0 stays put. */
  idleMinutes?: number;
  keyboard?: KeyboardMode;
  font?: FontPreference;
  defaultView?: string;
  showWeekNumbers?: boolean;
  navigationLayout?: NavigationLayout;
  calendarMeals?: CalendarMealsDisplay;
};

export const MAIN_VIEW_OPTIONS: NavigationItem[] = [
  { path: "/home", label: "Home", shortLabel: "Home", icon: "i-lucide-house" },
  { path: "/calendar", label: "Calendar", shortLabel: "Calendar", icon: "i-lucide-calendar-days" },
  { path: "/toDoLists", label: "Tasks", shortLabel: "Tasks", icon: "i-lucide-list-todo" },
  { path: "/shoppingLists", label: "Shopping Lists", shortLabel: "Shopping", icon: "i-lucide-shopping-cart" },
  { path: "/mealPlanner", label: "Meal Planner", shortLabel: "Meals", icon: "i-lucide-utensils" },
  { path: "/chores", label: "Chores", shortLabel: "Chores", icon: "i-lucide-star" },
  { path: "/timer", label: "Timer", shortLabel: "Timer", icon: "i-lucide-timer" },
  { path: "/draw", label: "Draw", shortLabel: "Draw", icon: "i-lucide-brush" },
];

export const NAVIGATION_ITEMS: NavigationItem[] = [
  ...MAIN_VIEW_OPTIONS,
  { path: "/settings", label: "Settings", shortLabel: "Settings", icon: "i-lucide-settings" },
];

export const COLOR_MODE_OPTIONS: { value: ColorModePreference; label: string; icon: string }[] = [
  { value: "light", label: "Light", icon: "i-lucide-sun" },
  { value: "dark", label: "Dark", icon: "i-lucide-moon" },
  { value: "auto", label: "Automatic", icon: "i-lucide-sunset" },
  { value: "system", label: "Match device", icon: "i-lucide-monitor-smartphone" },
];

export const NAVIGATION_LAYOUT_OPTIONS: { value: NavigationLayout; label: string }[] = [
  { value: "auto", label: "Auto" },
  { value: "sidebar", label: "Sidebar" },
  { value: "dock", label: "Dock" },
];

export const CALENDAR_MEALS_OPTIONS: { value: CalendarMealsDisplay; label: string }[] = [
  { value: "off", label: "Off" },
  { value: "event", label: "All-day event" },
  { value: "icon", label: "Day header icon" },
];

export const KEYBOARD_OPTIONS: { value: KeyboardMode; label: string }[] = [
  { value: "auto", label: "Automatic" },
  { value: "on", label: "On" },
  { value: "off", label: "Off" },
];

export const DEFAULT_IDLE_MINUTES = 2;

export const IDLE_OPTIONS: { value: number; label: string }[] = [
  { value: 1, label: "After 1 minute" },
  { value: 2, label: "After 2 minutes" },
  { value: 5, label: "After 5 minutes" },
  { value: 10, label: "After 10 minutes" },
  { value: 0, label: "Never" },
];

export const defaultClientPreferences: ClientPreferences = {
  colorMode: "system",
  idleMinutes: DEFAULT_IDLE_MINUTES,
  keyboard: "auto",
  font: "system",
  defaultView: "/home",
  showWeekNumbers: false,
  navigationLayout: "auto",
  calendarMeals: "off",
};

export const TODO_SORT_OPTIONS: { value: TodoSortMode; label: string }[] = [
  { value: "date", label: "Date" },
  { value: "priority", label: "Priority" },
  { value: "alpha", label: "A-Z" },
];

export const TODO_DUE_RANGE_OPTIONS: { value: TodoDueRange; label: string }[] = [
  { value: "all", label: "All" },
  { value: "day", label: "Today" },
  { value: "week", label: "This week" },
  { value: "month", label: "This month" },
];

export const MEAL_ENTRY_TYPE_OPTIONS: Record<MealEntryType, MealEntryTypeOption> = {
  breakfast: { label: "Breakfast", icon: "i-lucide-sunrise", accentClass: "border-l-warning bg-warning/10", iconClass: "text-warning" },
  lunch: { label: "Lunch", icon: "i-lucide-salad", accentClass: "border-l-success bg-success/10", iconClass: "text-success" },
  dinner: { label: "Dinner", icon: "i-lucide-utensils-crossed", accentClass: "border-l-primary bg-primary/10", iconClass: "text-primary" },
  side: { label: "Side", icon: "i-lucide-carrot", accentClass: "border-l-inverted bg-elevated", iconClass: "text-muted" },
  snack: { label: "Snack", icon: "i-lucide-cookie", accentClass: "border-l-secondary bg-secondary/10", iconClass: "text-secondary" },
  drink: { label: "Drink", icon: "i-lucide-cup-soda", accentClass: "border-l-info bg-info/10", iconClass: "text-info" },
  dessert: { label: "Dessert", icon: "i-lucide-cake-slice", accentClass: "border-l-error bg-error/10", iconClass: "text-error" },
};

const PRIORITY_COLORS: Record<Priority, string> = {
  LOW: "text-green-600 bg-green-50 dark:bg-green-950",
  MEDIUM: "text-yellow-600 bg-yellow-50 dark:bg-yellow-950",
  HIGH: "text-orange-600 bg-orange-50 dark:bg-orange-950",
  URGENT: "text-red-600 bg-red-50 dark:bg-red-950",
};

const FONT_STACKS: Record<FontPreference, string> = Object.fromEntries(
  FONT_PREFERENCES.map(f => [f.value, f.stack]),
) as Record<FontPreference, string>;

export const FONT_OPTIONS: { label: string; value: FontPreference }[]
  = FONT_PREFERENCES.map(({ value, label }) => ({ value, label }));

export function resolveNavigation(
  preference: NavigationLayout | undefined,
  isPortrait: boolean,
): ResolvedNavigation {
  if (preference === "sidebar" || preference === "dock")
    return preference;
  return isPortrait ? "dock" : "sidebar";
}

export function isActivePath(currentPath: string, path: string) {
  return currentPath.toLowerCase() === path.toLowerCase();
}

const timezoneValidityCache = new Map<string, boolean>();

export function isValidTimezone(timezone: string): boolean {
  const cached = timezoneValidityCache.get(timezone);
  if (cached !== undefined)
    return cached;
  let valid = false;
  try {
    valid = Intl.DateTimeFormat("en-US", { timeZone: timezone }).resolvedOptions().timeZone.length > 0;
  }
  catch {
    valid = false;
  }
  timezoneValidityCache.set(timezone, valid);
  return valid;
}

export function getDueRangeCutoff(
  range: TodoDueRange,
  now: Date,
  timezone: string,
): Date | null {
  if (range === "all")
    return null;

  const zone = isValidTimezone(timezone) ? timezone : "UTC";

  const nowInZone = fromDate(now, zone);
  const wallClockNow = new Date(
    nowInZone.year,
    nowInZone.month - 1,
    nowInZone.day,
    nowInZone.hour,
    nowInZone.minute,
    nowInZone.second,
  );

  let wallClockCutoff: Date;
  if (range === "day")
    wallClockCutoff = endOfDay(wallClockNow);
  else if (range === "week")
    wallClockCutoff = endOfWeek(wallClockNow, { weekStartsOn: 1 });
  else
    wallClockCutoff = endOfMonth(wallClockNow);

  return new CalendarDateTime(
    wallClockCutoff.getFullYear(),
    wallClockCutoff.getMonth() + 1,
    wallClockCutoff.getDate(),
    wallClockCutoff.getHours(),
    wallClockCutoff.getMinutes(),
    wallClockCutoff.getSeconds(),
    wallClockCutoff.getMilliseconds(),
  ).toDate(zone);
}

export function isTodoWithinDueRange(
  dueDate: Date | null,
  completed: boolean,
  cutoff: Date | null,
): boolean {
  if (!cutoff)
    return true;
  if (completed)
    return true;
  if (!dueDate)
    return true;
  return dueDate <= cutoff;
}

export function getPriorityColor(priority: Priority): string {
  return PRIORITY_COLORS[priority] ?? "text-muted bg-muted";
}

export function getFontStack(font: FontPreference | undefined): string {
  return FONT_STACKS[font ?? "system"] ?? DEFAULT_FONT_STACK;
}
