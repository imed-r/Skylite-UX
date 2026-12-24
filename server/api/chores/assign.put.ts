import prisma from "~/lib/prisma";

import { parseChoreId, parseUserId } from "../../utils/family";

/** Adds a picture chore to someone's daily list, or takes it off. */
export default defineEventHandler(async (event) => {
  const body = await readBody(event);
  const key = { userId: parseUserId(body?.userId), chore: parseChoreId(body?.chore) };

  if (body.assigned === true) {
    if (!await prisma.user.findUnique({ where: { id: key.userId }, select: { id: true } }))
      throw createError({ statusCode: 404, message: "Person not found" });
    await prisma.chore.upsert({ where: { userId_chore: key }, create: key, update: {} });
  }
  else {
    await prisma.chore.deleteMany({ where: key });
  }
  return { success: true };
});
