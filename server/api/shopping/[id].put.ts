import prisma from "~/lib/prisma";

import { parseShoppingChanges } from "../../utils/shopping";

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, "id")!;
  const data = parseShoppingChanges(await readBody(event));
  const [item] = await prisma.shoppingListItem.updateManyAndReturn({ where: { id }, data });
  if (!item)
    throw createError({ statusCode: 404, message: "That item is no longer on the list" });
  return item;
});
