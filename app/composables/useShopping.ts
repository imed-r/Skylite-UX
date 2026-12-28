import type { ShoppingItem } from "~/types/database";

type ShoppingChanges = Partial<Pick<ShoppingItem, "name" | "quantity" | "notes" | "checked">>;

export const SHOPPING_KEY = "shopping-items";

/** The family's one shopping list. Changes show at once and are undone if they cannot be saved. */
export function useShopping() {
  const { data } = useNuxtData<ShoppingItem[]>(SHOPPING_KEY);
  const items = computed(() => data.value ?? []);

  async function save(next: ShoppingItem[], request: () => Promise<unknown>) {
    data.value = next;
    try {
      await request();
    }
    finally {
      await refreshNuxtData(SHOPPING_KEY);
    }
  }

  function addItems(names: string[]) {
    return save(items.value, () => $fetch("/api/shopping", { method: "POST", body: { names } }));
  }

  function updateItem(id: string, changes: ShoppingChanges) {
    return save(
      items.value.map(item => item.id === id ? { ...item, ...changes } : item),
      () => $fetch<unknown>(`/api/shopping/${id}`, { method: "PUT", body: changes }),
    );
  }

  function removeItem(id: string) {
    return save(
      items.value.filter(item => item.id !== id),
      () => $fetch<unknown>(`/api/shopping/${id}`, { method: "DELETE" }),
    );
  }

  function clearChecked() {
    return save(
      items.value.filter(item => !item.checked),
      () => $fetch("/api/shopping/clear", { method: "POST" }),
    );
  }

  return { items, addItems, updateItem, removeItem, clearChecked };
}
