import prisma from "~/lib/prisma";

import { parseNewItems } from "../../utils/shopping";

export default defineEventHandler(async (event) => {
  const body = await readBody(event);
  const items = parseNewItems(body?.names);
  const last = await prisma.shoppingListItem.aggregate({ _max: { order: true } });
  const start = (last._max.order ?? -1) + 1;
  return prisma.shoppingListItem.createManyAndReturn({
    data: items.map((item, i) => ({ ...item, order: start + i })),
  });
});
