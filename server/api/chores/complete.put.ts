import prisma from "~/lib/prisma";

import { parseChoreId, parseUserId } from "../../utils/family";
import { isDateKey } from "../../utils/home";

export default defineEventHandler(async (event) => {
  const body = await readBody(event);
  const date: unknown = body?.date;
  if (!isDateKey(date))
    throw createError({ statusCode: 400, message: "A valid date is required" });
  const key = { userId: parseUserId(body.userId), chore: parseChoreId(body.chore), date };

  if (body.done === true) {
    if (!await prisma.user.findUnique({ where: { id: key.userId }, select: { id: true } }))
      throw createError({ statusCode: 404, message: "Person not found" });
    await prisma.choreCompletion.upsert({ where: { userId_chore_date: key }, create: key, update: {} });
  }
  else {
    await prisma.choreCompletion.deleteMany({ where: key });
  }
  return { success: true };
});
