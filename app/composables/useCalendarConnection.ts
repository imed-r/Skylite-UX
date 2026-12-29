import { useIntervalFn } from "@vueuse/core";

import type { Integration } from "~/types/database";

import { isOnWall } from "~/lib/wallHelper";
import { integrationNeedsReauth } from "~/types/integrations";

/** Calendars are connected on a phone; the wall only shows the code and waits. */
export function useCalendarConnection() {
  const { integrations } = useIntegrations();
  const isCodeOpen = ref(false);
  const connected = computed(() => (integrations.value as Integration[])
    .filter(integration => ["google", "iCal"].includes(integration.service) && !integrationNeedsReauth(integration)));

  function connectCalendar() {
    if (isOnWall())
      isCodeOpen.value = true;
    else
      navigateTo("/connect/google");
  }

  useIntervalFn(() => {
    if (isCodeOpen.value)
      refreshNuxtData("integrations");
  }, 3000);
  watch(() => connected.value.length, (count, before) => {
    if (count > before)
      isCodeOpen.value = false;
  });

  return { isCodeOpen, connected, connectCalendar };
}
