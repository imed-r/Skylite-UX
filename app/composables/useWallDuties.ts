import { useIntervalFn } from "@vueuse/core";
import { consola } from "consola";

import { getUpdateStatus, isOnWall, setWallTimezone, useIsUpdateReady } from "~/lib/wallHelper";
import { TIMEZONE_KEY } from "~/plugins/03.appInit";

const UPDATE_CHECK_MS = 3 * 60 * 60_000;
const FIRST_CHECK_MS = 60_000;

/** What only the wall display itself does: welcome a new family, look for updates, set its clock. */
export function useWallDuties() {
  const isUpdateReady = useIsUpdateReady();
  const { data: display } = useNuxtData<{ timezone: string }>(TIMEZONE_KEY);
  const route = useRoute();

  async function lookForUpdate() {
    if (!isOnWall())
      return;
    try {
      isUpdateReady.value = Boolean((await getUpdateStatus()).available);
    }
    catch {
      // Not a wall display, or its helper is restarting
    }
  }

  async function welcome() {
    if (route.path === "/welcome")
      return;
    try {
      const { isNeeded } = await $fetch<{ isNeeded: boolean }>("/api/display/setup");
      if (isNeeded)
        await navigateTo("/welcome");
    }
    catch (error) {
      consola.warn("Wall: Setup could not be checked:", error);
    }
  }

  function syncClock() {
    const timezone = display.value?.timezone;
    if (timezone && timezone !== Intl.DateTimeFormat().resolvedOptions().timeZone)
      setWallTimezone(timezone).catch(() => {});
  }

  onMounted(() => {
    if (!isOnWall())
      return;
    void welcome();
    syncClock();
    setTimeout(lookForUpdate, FIRST_CHECK_MS);
  });
  useIntervalFn(lookForUpdate, UPDATE_CHECK_MS);
}
