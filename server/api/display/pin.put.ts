import prisma from "~/lib/prisma";

import { canForgetPin, hashPin, isPin, PIN_KEY, requirePin } from "../../utils/pin";

/** Sets, changes or (with null) removes the PIN. */
export default defineEventHandler(async (event) => {
  const body = await readBody(event);
  const pin: unknown = body?.pin;
  if (pin !== null && !isPin(pin))
    throw createError({ statusCode: 400, message: "A PIN has 4 digits." });
  if (!(pin === null && body.isForgotten === true && canForgetPin()))
    await requirePin(body.current);

  if (pin === null) {
    await prisma.homeSetting.deleteMany({ where: { key: PIN_KEY } });
  }
  else {
    const value = hashPin(pin);
    await prisma.homeSetting.upsert({ where: { key: PIN_KEY }, create: { key: PIN_KEY, value }, update: { value } });
  }
  return { isSet: pin !== null, canForget: canForgetPin() };
});
