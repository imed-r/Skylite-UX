import prisma from "~/lib/prisma";

import { parseChoreId, parseTimerDuration, parseUserId, toFamilyTimer } from "../../utils/family";

/** Starts someone's timer, replacing any they already had. */
export default defineEventHandler(async (event) => {
  const body = await readBody(event);
  const userId = parseUserId(body?.userId);
  const durationMs = parseTimerDuration(body.durationMs);
  const chore = body.chore ? parseChoreId(body.chore) : null;
  if (!await prisma.user.findUnique({ where: { id: userId }, select: { id: true } }))
    throw createError({ statusCode: 404, message: "Person not found" });

  const now = Date.now();
  const data = {
    chore,
    durationMs,
    endsAt: new Date(now + durationMs),
    remainingMs: null,
    createdAt: new Date(now),
  };
  const timer = await prisma.timer.upsert({
    where: { userId },
    create: { userId, ...data },
    update: data,
  });
  return toFamilyTimer(timer, now);
});
