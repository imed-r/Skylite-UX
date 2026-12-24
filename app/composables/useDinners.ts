import type { MaybeRefOrGetter } from "vue";

import type { HomeDinner } from "~/types/home";

/** Planned dinners between two "YYYY-MM-DD" dates, refetched when the dates change. */
export function useDinners(key: string, range: MaybeRefOrGetter<{ start: string; end: string }>) {
  return useAsyncData(
    key,
    () => $fetch<HomeDinner[]>("/api/home/dinners", { query: toValue(range) }),
    { watch: [() => toValue(range).start, () => toValue(range).end], default: (): HomeDinner[] => [] },
  );
}

export function describeDinner(dinner: HomeDinner) {
  return [dinner.source, dinner.minutes ? `${dinner.minutes} minutes` : null].filter(Boolean).join(", ");
}
