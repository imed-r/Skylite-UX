export type KeyboardLayout = "letters" | "symbols" | "numbers";
export type KeyboardMode = "auto" | "on" | "off";
export type EditableField = HTMLInputElement | HTMLTextAreaElement;

const TEXT_TYPES = new Set(["text", "search", "email", "url", "password", "tel", "number"]);
const EXACT_TYPES = new Set(["email", "url", "password"]);

export const KEYBOARD_ROWS: Record<KeyboardLayout, readonly (readonly string[])[]> = {
  letters: [
    [..."1234567890"],
    [..."qwertyuiop"],
    [..."asdfghjkl"],
    [..."zxcvbnm'"],
  ],
  symbols: [
    [..."1234567890"],
    [..."!@#$%^&*()"],
    [..."-_=+/\\:;\"~"],
    [..."?[]{}<>|"],
  ],
  numbers: [[..."123"], [..."456"], [..."789"], [..."-0."]],
};

/** The text field a tap or focus landed on, if it can be typed in. */
export function getEditableField(target: EventTarget | null): EditableField | null {
  const isField = target instanceof HTMLTextAreaElement
    || (target instanceof HTMLInputElement && TEXT_TYPES.has(target.type));
  return isField && !target.readOnly && !target.disabled ? target : null;
}

export function wantsNumbers(field: EditableField) {
  return field.type === "number" || ["numeric", "decimal"].includes(field.inputMode);
}

/** Capitals start a sentence, but never an address or a password. */
export function shouldCapitalize(field: EditableField) {
  if (EXACT_TYPES.has(field.type) || wantsNumbers(field) || field.autocapitalize === "none")
    return false;
  return /(?:^|[.!?]\s+|\n)$/.test(field.value.slice(0, field.selectionStart ?? field.value.length));
}

/** Phones and tablets bring their own keyboard; a Linux touchscreen does not. */
export function needsKeyboard(mode: KeyboardMode, userAgent: string, touchPoints: number) {
  if (mode !== "auto")
    return mode === "on";
  return touchPoints > 0 && /Linux/.test(userAgent) && !/Android/.test(userAgent);
}

function sendKey(field: EditableField, key: string) {
  const isAllowed = field.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
  field.dispatchEvent(new KeyboardEvent("keyup", { key, bubbles: true }));
  return isAllowed;
}

/*
 * execCommand is old but is the only way to type into a field as a person would: it keeps the
 * cursor, undo and length limits, and tells the page about the change.
 */
export function typeText(field: EditableField, text: string) {
  if (sendKey(field, text))
    document.execCommand("insertText", false, text);
}

export function deleteText(field: EditableField) {
  if (sendKey(field, "Backspace"))
    document.execCommand("delete");
}

export function pressEnter(field: EditableField) {
  if (!sendKey(field, "Enter"))
    return;
  if (field instanceof HTMLTextAreaElement)
    document.execCommand("insertText", false, "\n");
  else
    field.form?.querySelector<HTMLElement>("[type=submit]")?.click();
}
