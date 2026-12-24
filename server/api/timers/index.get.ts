import prisma from "~/lib/prisma";

import type { FamilyTimer } from "../../../app/types/family";

import { toFamilyTimer } from "../../utils/family";

const FORGOTTEN_MS = 60 * 60 * 1000;

export default defineEventHandler(async (): Promise<FamilyTimer[]> => {
  const now = Date.now();
  const timers = await prisma.timer.findMany({
    // A timer nobody answered for an hour stops asking for attention.
    where: { OR: [{ endsAt: null }, { endsAt: { gt: new Date(now - FORGOTTEN_MS) } }] },
    orderBy: { createdAt: "asc" },
  });
  return timers.map(timer => toFamilyTimer(timer, now));
});
