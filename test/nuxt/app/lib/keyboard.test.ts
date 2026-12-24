import { describe, expect, it, vi } from "vitest";

import { getEditableField, needsKeyboard, pressEnter, shouldCapitalize, wantsNumbers } from "~/lib/keyboard";

const WALL = "Mozilla/5.0 (X11; Linux aarch64) AppleWebKit/537.36 Chrome/140.0.0.0 Safari/537.36";
const ANDROID = "Mozilla/5.0 (Linux; Android 16; Pixel) AppleWebKit/537.36";
const IPAD = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/19.0 Safari/605.1.15";

function input(attributes: Record<string, string> = {}, value = "") {
  const element = document.createElement("input");
  Object.entries(attributes).forEach(([name, content]) => element.setAttribute(name, content));
  element.value = value;
  return element;
}

describe("on-screen keyboard", () => {
  it("appears by itself only on a Linux touchscreen", () => {
    expect(needsKeyboard("auto", WALL, 10)).toBe(true);
    expect(needsKeyboard("auto", WALL, 0)).toBe(false);
    expect(needsKeyboard("auto", ANDROID, 5)).toBe(false);
    expect(needsKeyboard("auto", IPAD, 5)).toBe(false);
    expect(needsKeyboard("on", IPAD, 5)).toBe(true);
    expect(needsKeyboard("off", WALL, 10)).toBe(false);
  });

  it("opens for text fields only", () => {
    expect(getEditableField(input())).not.toBeNull();
    expect(getEditableField(document.createElement("textarea"))).not.toBeNull();
    expect(getEditableField(input({ type: "checkbox" }))).toBeNull();
    expect(getEditableField(input({ readonly: "" }))).toBeNull();
    expect(getEditableField(input({ disabled: "" }))).toBeNull();
    expect(getEditableField(document.createElement("button"))).toBeNull();
    expect(getEditableField(null)).toBeNull();
  });

  it("offers numbers and capitals where they fit", () => {
    expect(wantsNumbers(input({ type: "number" }))).toBe(true);
    expect(wantsNumbers(input())).toBe(false);
    expect(shouldCapitalize(input())).toBe(true);
    expect(shouldCapitalize(input({}, "Milk"))).toBe(false);
    expect(shouldCapitalize(input({}, "Done. "))).toBe(true);
    expect(shouldCapitalize(input({ type: "password" }))).toBe(false);
    expect(shouldCapitalize(input({ type: "email" }))).toBe(false);
  });

  it("presses the form's button on Enter unless the page handles the key", () => {
    const form = document.createElement("form");
    const button = document.createElement("button");
    button.type = "submit";
    const field = input();
    form.append(field, button);
    const click = vi.spyOn(button, "click").mockImplementation(() => {});

    pressEnter(field);
    expect(click).toHaveBeenCalledOnce();
    field.addEventListener("keydown", event => event.preventDefault());
    pressEnter(field);
    expect(click).toHaveBeenCalledOnce();
  });
});
