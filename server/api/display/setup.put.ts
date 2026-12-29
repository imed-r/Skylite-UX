import prisma from "~/lib/prisma";

import { SETUP_DONE_KEY } from "../../utils/family";

export default defineEventHandler(async () => {
  const key = SETUP_DONE_KEY;
  await prisma.homeSetting.upsert({ where: { key }, create: { key, value: true }, update: { value: true } });
  return { isDone: true };
});
