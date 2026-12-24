import prisma from "~/lib/prisma";

const GALLERY_SIZE = 200;

export default defineEventHandler(() =>
  prisma.drawing.findMany({
    select: { id: true, thumbnail: true, updatedAt: true },
    orderBy: { updatedAt: "desc" },
    take: GALLERY_SIZE,
  }));
