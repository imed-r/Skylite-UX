import { defineNitroPlugin } from "nitropack/runtime/plugin";

import { syncTodoist } from "../utils/todoistSync";

const CHECK_INTERVAL_MS = 15_000;
const AFTER_CHANGE_MS = 400;
const SYNCED_PATHS = /^\/api\/(?:todos|todo-columns|shopping-lists|shopping-list-items)(?:\/|\?|$)/;

export default defineNitroPlugin((nitroApp) => {
  const interval = setInterval(() => void syncTodoist(), CHECK_INTERVAL_MS);
  let soon: ReturnType<typeof setTimeout> | undefined;

  // A tap on the wall should reach the phones right away, not at the next check.
  nitroApp.hooks.hook("afterResponse", (event) => {
    if (event.method === "GET" || !SYNCED_PATHS.test(event.path))
      return;
    clearTimeout(soon);
    soon = setTimeout(() => void syncTodoist(), AFTER_CHANGE_MS);
  });

  nitroApp.hooks.hook("close", () => {
    clearInterval(interval);
    clearTimeout(soon);
  });
});
