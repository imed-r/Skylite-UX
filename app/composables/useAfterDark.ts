import { useDocumentVisibility, useIntervalFn } from "@vueuse/core";
import { consola } from "consola";

/** The last answer, so a reload opens in the right appearance straight away */
export const AFTER_DARK_STORAGE_KEY = "skylite-after-dark";
const REFRESH_MS = 60_000;

/** Whether the sun is down at home. Drives the "Automatic" appearance. */
export function useAfterDark() {
  return useState("after-dark", () => false);
}

/** Keeps `useAfterDark` current while this device uses the automatic appearance. */
export function useAfterDarkRefresh() {
  const afterDark = useAfterDark();
  const { preferences } = useClientPreferences();
  const visibility = useDocumentVisibility();
  const isAutomatic = computed(() => preferences.value?.colorMode === "auto");

  async function refresh() {
    if (!isAutomatic.value || visibility.value !== "visible")
      return;
    try {
      afterDark.value = (await $fetch<{ dark: boolean }>("/api/display/daylight")).dark;
      localStorage.setItem(AFTER_DARK_STORAGE_KEY, String(afterDark.value));
    }
    catch (error) {
      consola.warn("After Dark: Could not check daylight:", error);
    }
  }

  if (import.meta.client) {
    useIntervalFn(refresh, REFRESH_MS);
    watch([isAutomatic, visibility], refresh);
    onMounted(refresh);
  }
}
