import prisma from "~/lib/prisma";

export default defineEventHandler(async (event) => {
  await prisma.timer.deleteMany({ where: { id: getRouterParam(event, "id") ?? "" } });
  return { success: true };
});
