import { loadTimezone } from "../utils/displayTimezone";

export default defineEventHandler(async () => {
  if (!useRuntimeConfig().public.demo)
    await loadTimezone();
});
