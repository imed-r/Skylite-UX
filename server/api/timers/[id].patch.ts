import prisma from "~/lib/prisma";

import { applyTimerAction, toFamilyTimer } from "../../utils/family";

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, "id") ?? "";
  const body = await readBody(event);
  const timer = await prisma.timer.findUnique({ where: { id } });
  if (!timer)
    throw createError({ statusCode: 404, message: "Timer not found" });

  const now = Date.now();
  const data = applyTimerAction(timer, body?.action, now);
  const updated = data ? await prisma.timer.update({ where: { id }, data }) : timer;
  return toFamilyTimer(updated, now);
});
