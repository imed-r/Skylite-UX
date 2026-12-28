import type { ShoppingItem } from "~/types/database";

import { $fetch, url } from "@nuxt/test-utils/e2e";
import { describe, it, expect } from "vitest";

const getItems = () => $fetch<ShoppingItem[]>(url("/api/shopping"));
async function add(...names: string[]) {
  return await $fetch(url("/api/shopping"), { method: "POST", body: { names } }) as ShoppingItem[];
}

describe("Shopping List E2E", () => {
  it("shows the page", async () => {
    expect(await $fetch(url("/shoppinglists"))).toContain("Shopping");
  });

  it("adds several items at once, in order", async () => {
    const [milk, eggs] = await add("E2E Milk x2", "E2E Eggs");
    expect(milk).toMatchObject({ name: "E2E Milk", quantity: 2, checked: false });
    expect(eggs!.order).toBe(milk!.order + 1);
  });

  it("ticks and changes an item without touching the rest", async () => {
    const [item] = await add("E2E Bread");
    await $fetch(url(`/api/shopping/${item!.id}`), { method: "PUT", body: { quantity: 3, notes: "Sliced" } });
    await $fetch(url(`/api/shopping/${item!.id}`), { method: "PUT", body: { checked: true } });
    expect((await getItems()).find(({ id }) => id === item!.id)).toMatchObject({
      name: "E2E Bread",
      quantity: 3,
      notes: "Sliced",
      checked: true,
    });
  });

  it("deletes one item and clears the ticked ones", async () => {
    const [gone, ticked, kept] = await add("E2E Gone", "E2E Ticked", "E2E Kept");
    await $fetch(url(`/api/shopping/${gone!.id}`), { method: "DELETE" as const });
    await $fetch(url(`/api/shopping/${ticked!.id}`), { method: "PUT", body: { checked: true } });
    await $fetch(url("/api/shopping/clear"), { method: "POST" });
    const ids = (await getItems()).map(({ id }) => id);
    expect(ids).toContain(kept!.id);
    expect(ids).not.toContain(gone!.id);
    expect(ids).not.toContain(ticked!.id);
  });

  it("says so when an item is already gone", async () => {
    await expect($fetch(url("/api/shopping/nope"), { method: "PUT", body: { checked: true } })).rejects.toThrow();
  });
});
