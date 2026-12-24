import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { CHORES, getChoreImage, getPersonChores } from "../../../../app/lib/chores";
import { fitDrawing } from "../../../../app/lib/drawing";
import { resolveTheme, THEMES } from "../../../../app/lib/themes";

describe("chores", () => {
  it("has a picture for every chore", () => {
    expect(CHORES).toHaveLength(13);
    for (const { id } of CHORES)
      expect(existsSync(`public${getChoreImage(id)}`), id).toBe(true);
  });

  it("lists one person's chores in catalog order", () => {
    const chores = [
      { userId: "a", chore: "read", done: true },
      { userId: "b", chore: "sweep", done: false },
      { userId: "a", chore: "shoes", done: false },
      { userId: "a", chore: "retired-chore", done: false },
    ];
    expect(getPersonChores(chores, "a")).toEqual([
      { id: "shoes", label: "Shoes", done: false },
      { id: "read", label: "Read", done: true },
    ]);
  });
});

describe("themes", () => {
  it("has colors, a picture and a background for every theme", () => {
    const css = readFileSync("app/assets/css/themes.css", "utf8");
    for (const { id } of THEMES) {
      expect(css).toContain(`[data-theme="${id}"] {`);
      expect(existsSync(`public/art/themes/${id}.svg`), id).toBe(true);
      expect(existsSync(`public/art/motifs/${id}.svg`), id).toBe(true);
    }
  });

  it("falls back to the default for unknown themes", () => {
    expect(resolveTheme("winter")).toBe("winter");
    expect(resolveTheme("nope")).toBe("peacock");
    expect(resolveTheme(undefined)).toBe("peacock");
  });
});

describe("drawing", () => {
  it("fits a picture from another screen without stretching it", () => {
    expect(fitDrawing({ width: 1000, height: 500 }, { width: 500, height: 800 }))
      .toEqual({ scale: 0.5, width: 500, height: 250 });
  });
});
