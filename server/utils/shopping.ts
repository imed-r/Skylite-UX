import { parseItemTitle } from "./todoist";

const MAX_NAME_LENGTH = 200;
const MAX_NOTES_LENGTH = 1000;
const MAX_QUANTITY = 999;

function badRequest(message: string): never {
  throw createError({ statusCode: 400, message });
}

export function parseShoppingName(value: unknown) {
  const name = typeof value === "string" ? value.trim() : "";
  if (!name || name.length > MAX_NAME_LENGTH)
    badRequest(`An item needs a name of at most ${MAX_NAME_LENGTH} letters`);
  return name;
}

/** Checks only the fields that were sent, so ticking an item leaves the rest alone. */
export function parseShoppingChanges(body: Record<string, unknown> | null | undefined) {
  const { name, quantity, notes, checked } = body ?? {};
  if (quantity !== undefined && (!Number.isInteger(quantity) || Number(quantity) < 1 || Number(quantity) > MAX_QUANTITY))
    badRequest(`Quantity must be a whole number from 1 to ${MAX_QUANTITY}`);
  if (notes !== undefined && notes !== null && (typeof notes !== "string" || notes.length > MAX_NOTES_LENGTH))
    badRequest("Notes are too long");
  if (checked !== undefined && typeof checked !== "boolean")
    badRequest("Checked must be true or false");
  return {
    ...(name !== undefined && { name: parseShoppingName(name) }),
    ...(quantity !== undefined && { quantity: Number(quantity) }),
    ...(notes !== undefined && { notes: (notes as string | null)?.trim() || null }),
    ...(checked !== undefined && { checked }),
  };
}

/** "Milk x2" typed into the add box means two of them. */
export function parseNewItems(names: unknown) {
  if (!Array.isArray(names) || !names.length || names.length > 200)
    badRequest("Nothing to add");
  return names.map(name => parseItemTitle(parseShoppingName(name)));
}
