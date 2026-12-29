import { useEventListener, useIntervalFn } from "@vueuse/core";

import { useIsUpdating } from "~/lib/wallHelper";
import { DEFAULT_IDLE_MINUTES } from "~/types/ui";

const CHECK_MS = 5000;
const HOME_PATH = "/home";
const ACTIVITY = ["pointerdown", "pointermove", "wheel", "keydown", "input", "touchstart"] as const;

/** Goes up each time the screen has been left alone, so the home page can close what is open. */
export function useIdleCount() {
  return useState("idle-count", () => 0);
}

/** Returns to the home page once nobody has touched the screen for a while. */
export function useIdleReturn() {
  const idleCount = useIdleCount();
  const route = useRoute();
  const { preferences } = useClientPreferences();
  const { data: timers } = useNuxtData<unknown[]>("timers");
  const isUpdating = useIsUpdating();
  let lastActive = Date.now();
  let isIdle = false;

  function handleActivity() {
    lastActive = Date.now();
    isIdle = false;
  }

  // Drawings stay up, a child racing the clock needs to keep seeing it, and signing in on a
  // phone means switching between apps. Pages can't be opened in the middle of an update.
  function isStaying() {
    return isUpdating.value || route.path === "/welcome" || route.path === "/draw" || route.path.startsWith("/connect/") || (route.path === "/timer" && !!timers.value?.length);
  }

  function check() {
    const minutes = preferences.value?.idleMinutes ?? DEFAULT_IDLE_MINUTES;
    if (isStaying())
      return handleActivity();
    if (!minutes || isIdle || Date.now() - lastActive < minutes * 60_000)
      return;
    isIdle = true;
    idleCount.value += 1;
    if (route.path !== HOME_PATH)
      navigateTo(HOME_PATH);
  }

  if (import.meta.client) {
    useEventListener(window, [...ACTIVITY], handleActivity, { passive: true, capture: true });
    useIntervalFn(check, CHECK_MS);
  }
}
