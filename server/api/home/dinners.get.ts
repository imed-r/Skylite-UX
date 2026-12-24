import prisma from "~/lib/prisma";

import { isDateKey } from "../../utils/home";

export default defineEventHandler(async (event) => {
  const { start, end } = getQuery(event);
  if (!isDateKey(start) || !isDateKey(end)) {
    throw createError({
      statusCode: 400,
      message: "Start and end dates are required",
    });
  }

  return prisma.homeDinner.findMany({
    where: { date: { gte: start, lte: end } },
    select: { date: true, title: true, source: true, minutes: true },
    orderBy: { date: "asc" },
  });
});
