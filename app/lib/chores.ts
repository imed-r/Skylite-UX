import type { ChoreStatus } from "~/types/family";

type ChoreDefinition = { id: string; label: string };

/** Pictures live in public/art/chores/<id>.svg */
export const CHORES: readonly ChoreDefinition[] = [
  { id: "shoes", label: "Shoes" },
  { id: "jacket", label: "Jacket" },
  { id: "backpack", label: "Backpack" },
  { id: "lunch-box", label: "Lunch Box" },
  { id: "wash-hands", label: "Wash Hands" },
  { id: "brush-teeth", label: "Brush Teeth" },
  { id: "dishes", label: "Dishes" },
  { id: "wash-table", label: "Wash Table" },
  { id: "sweep", label: "Sweep" },
  { id: "vacuum", label: "Vacuum" },
  { id: "laundry", label: "Laundry" },
  { id: "clean-toys", label: "Clean Toys" },
  { id: "read", label: "Read" },
];

export function getChore(id: string | null | undefined) {
  return CHORES.find(chore => chore.id === id);
}

export function getChoreImage(id: string) {
  return `/art/chores/${id}.svg`;
}

/** One person's chores in catalog order, so each picture is always found in the same place. */
export function getPersonChores(chores: readonly ChoreStatus[], userId: string) {
  return CHORES.flatMap(({ id, label }) => {
    const match = chores.find(item => item.userId === userId && item.chore === id);
    return match ? [{ id, label, done: match.done }] : [];
  });
}
