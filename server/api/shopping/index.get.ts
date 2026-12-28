import prisma from "~/lib/prisma";

export default defineEventHandler(() =>
  prisma.shoppingListItem.findMany({ orderBy: [{ order: "asc" }, { id: "asc" }] }));
