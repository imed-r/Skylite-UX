import prisma from "~/lib/prisma";

import { parseDrawing } from "../../utils/family";

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, "id") ?? "";
  const data = parseDrawing(await readBody(event));
  const { count } = await prisma.drawing.updateMany({ where: { id }, data });
  if (!count)
    throw createError({ statusCode: 404, message: "Drawing not found" });
  return { id };
});
