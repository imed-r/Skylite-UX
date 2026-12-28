import prisma from "~/lib/prisma";

export default defineEventHandler(async (event) => {
  await prisma.shoppingListItem.deleteMany({ where: { id: getRouterParam(event, "id")! } });
  return { success: true };
});
