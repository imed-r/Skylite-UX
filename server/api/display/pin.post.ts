import { requirePin } from "../../utils/pin";

/** Checks a PIN typed in front of Settings. */
export default defineEventHandler(async (event) => {
  await requirePin((await readBody(event))?.pin);
  return { ok: true };
});
