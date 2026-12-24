import type { ChoreStatus } from "~/types/family";

import { formatAppDateKey } from "~/lib/appTimezone";
import { getChore, getPersonChores } from "~/lib/chores";

const CHORES_KEY = "chores";

export function useChores() {
  const { data } = useAsyncData(
    CHORES_KEY,
    // The date is worked out on every request, so lists start fresh each morning.
    () => $fetch<ChoreStatus[]>("/api/chores", { query: { date: formatAppDateKey(new Date()) } }),
    { default: () => [] },
  );
  const { celebrate } = useCelebration();
  const { showError } = useAlertToast();

  async function save(url: string, body: object, next: ChoreStatus[]) {
    const previous = data.value;
    data.value = next;
    try {
      await $fetch(url, { method: "PUT", body });
      return true;
    }
    catch {
      data.value = previous;
      showError("Change Not Saved", "Please try again.");
      return false;
    }
  }

  async function setAssigned(userId: string, chore: string, assigned: boolean) {
    const others = data.value.filter(item => item.userId !== userId || item.chore !== chore);
    const saved = await save(
      "/api/chores/assign",
      { userId, chore, assigned },
      assigned ? [...others, { userId, chore, done: false }] : others,
    );
    if (saved)
      await refreshNuxtData(CHORES_KEY);
  }

  async function setDone(user: { id: string; name: string }, chore: string, done: boolean) {
    const next = data.value.map(item =>
      item.userId === user.id && item.chore === chore ? { ...item, done } : item);
    const saved = await save(
      "/api/chores/complete",
      { userId: user.id, chore, done, date: formatAppDateKey(new Date()) },
      next,
    );
    if (saved && done) {
      const list = getPersonChores(next, user.id);
      const allDone = list.length > 1 && list.every(item => item.done);
      celebrate({ name: user.name, chore: getChore(chore)?.id, allDone });
    }
    return saved;
  }

  return { chores: data, setAssigned, setDone };
}
