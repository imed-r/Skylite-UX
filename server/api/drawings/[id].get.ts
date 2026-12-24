import prisma from "~/lib/prisma";

export default defineEventHandler(async (event) => {
  const drawing = await prisma.drawing.findUnique({ where: { id: getRouterParam(event, "id") ?? "" } });
  if (!drawing)
    throw createError({ statusCode: 404, message: "Drawing not found" });
  return drawing;
});
