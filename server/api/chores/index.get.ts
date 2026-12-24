import prisma from "~/lib/prisma";

import type { ChoreStatus } from "../../../app/types/family";

import { isDateKey } from "../../utils/home";

export default defineEventHandler(async (event): Promise<ChoreStatus[]> => {
  const { date } = getQuery(event);
  if (!isDateKey(date))
    throw createError({ statusCode: 400, message: "A valid date is required" });

  const [chores, completions] = await Promise.all([
    prisma.chore.findMany({ select: { userId: true, chore: true } }),
    prisma.choreCompletion.findMany({ where: { date }, select: { userId: true, chore: true } }),
  ]);
  const done = new Set(completions.map(({ userId, chore }) => `${userId}/${chore}`));
  return chores.map(item => ({ ...item, done: done.has(`${item.userId}/${item.chore}`) }));
});
