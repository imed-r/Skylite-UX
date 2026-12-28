import { describe, expect, it } from "vitest";

import { parseNewItems, parseShoppingChanges } from "../../../../server/utils/shopping";

describe("shopping list input", () => {
  it("reads a quantity typed after the name", () => {
    expect(parseNewItems([" Milk x2 ", "Eggs"])).toEqual([
      { name: "Milk", quantity: 2 },
      { name: "Eggs", quantity: 1 },
    ]);
  });

  it("refuses an empty add", () => {
    for (const names of [undefined, [], [""], ["  "], [5], ["x".repeat(201)]])
      expect(() => parseNewItems(names)).toThrow();
  });

  it("changes only what was sent", () => {
    expect(parseShoppingChanges({ checked: true })).toEqual({ checked: true });
    expect(parseShoppingChanges({ name: " Milk ", notes: " " })).toEqual({ name: "Milk", notes: null });
    expect(parseShoppingChanges(undefined)).toEqual({});
  });

  it("refuses values that make no sense", () => {
    for (const body of [{ name: "" }, { quantity: 0 }, { quantity: 1.5 }, { quantity: "2" }, { checked: "yes" }, { notes: 3 }])
      expect(() => parseShoppingChanges(body)).toThrow();
  });
});
