import { useDocumentVisibility, useIntervalFn } from "@vueuse/core";
import { consola } from "consola";

const LIVE_REFRESH_MS = 10_000;

/**
 * Keeps shared data current while a page is open, so edits made on another
 * phone or the wall display appear without a reload. Pauses while hidden and
 * catches up as soon as the page is visible again.
 */
export function useLiveRefresh(keys: string[], intervalMs = LIVE_REFRESH_MS) {
  const visibility = useDocumentVisibility();
  let isRefreshing = false;

  async function refresh() {
    if (isRefreshing || visibility.value !== "visible")
      return;
    isRefreshing = true;
    try {
      await refreshNuxtData(keys);
    }
    catch (error) {
      consola.warn("Live Refresh: Refresh failed:", error);
    }
    finally {
      isRefreshing = false;
    }
  }

  useIntervalFn(refresh, intervalMs);
  watch(visibility, refresh);

  return { refresh };
}
