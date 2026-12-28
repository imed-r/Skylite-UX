import prisma from "~/lib/prisma";

export default defineEventHandler(async () => {
  await prisma.shoppingListItem.deleteMany({ where: { checked: true } });
  return { success: true };
});
