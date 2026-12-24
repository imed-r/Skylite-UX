import { useNow } from "@vueuse/core";

import type { FamilyTimer } from "~/types/family";

const TIMERS_KEY = "timers";

/** endsAt is on this device's clock, so a phone with the wrong time still counts down correctly. */
type LocalTimer = FamilyTimer & { endsAt: number };

function toLocal(timer: FamilyTimer): LocalTimer {
  return { ...timer, endsAt: Date.now() + timer.remainingMs };
}

export function useTimers() {
  const { data } = useAsyncData(
    TIMERS_KEY,
    async () => (await $fetch<FamilyTimer[]>("/api/timers")).map(toLocal),
    { server: false, default: () => [] },
  );
  const { users } = useUsers();
  const { setDone } = useChores();
  const { celebrate } = useCelebration();
  const { showError } = useAlertToast();
  const now = useNow({ interval: 1000 });

  const timers = computed(() => data.value.flatMap((timer) => {
    const user = users.value.find(item => item.id === timer.userId);
    if (!user)
      return [];
    const left = timer.paused ? timer.remainingMs : timer.endsAt - now.value.getTime();
    return [{ ...timer, user, left: Math.min(timer.durationMs, Math.max(0, left)), isOver: left <= 0 }];
  }));

  function put(timer: FamilyTimer) {
    data.value = [...data.value.filter(item => item.userId !== timer.userId), toLocal(timer)];
  }

  async function attempt(action: () => Promise<unknown>) {
    try {
      await action();
      return true;
    }
    catch {
      showError("Timer Not Changed", "Please try again.");
      await refreshNuxtData(TIMERS_KEY);
      return false;
    }
  }

  const startTimer = (userId: string, durationMs: number, chore: string | null) =>
    attempt(async () =>
      put(await $fetch<FamilyTimer>("/api/timers", { method: "POST", body: { userId, durationMs, chore } })));

  const changeTimer = (id: string, action: "pause" | "resume" | "add-minute") =>
    attempt(async () =>
      put(await $fetch<FamilyTimer>(`/api/timers/${id}`, { method: "PATCH", body: { action } })));

  const removeTimer = (id: string) =>
    attempt(async () => {
      await $fetch(`/api/timers/${id}`, { method: "DELETE" });
      data.value = data.value.filter(item => item.id !== id);
    });

  async function finishTimer(timer: { id: string; chore: string | null; user: { id: string; name: string } }) {
    if (!await removeTimer(timer.id))
      return;
    if (timer.chore)
      await setDone(timer.user, timer.chore, true);
    else
      celebrate({ name: timer.user.name, allDone: false });
  }

  return { timers, startTimer, changeTimer, removeTimer, finishTimer };
}

export function formatCountdown(ms: number) {
  const seconds = Math.ceil(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
