import prisma from "~/lib/prisma";

import { parseDrawing } from "../../utils/family";

export default defineEventHandler(async (event) => {
  const data = parseDrawing(await readBody(event));
  return prisma.drawing.create({ data, select: { id: true } });
});
