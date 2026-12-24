import prisma from "~/lib/prisma";

import { parseDinners } from "../../utils/home";

export default defineEventHandler(async (event) => {
  const body = await readBody(event);
  const dinners = parseDinners(body?.dinners);

  await prisma.$transaction(dinners.map(({ date, ...data }) =>
    data.title
      ? prisma.homeDinner.upsert({ where: { date }, create: { date, ...data }, update: data })
      : prisma.homeDinner.deleteMany({ where: { date } }),
  ));

  return { success: true };
});
