import prisma from "~/lib/prisma";

import { SETUP_DONE_KEY } from "../../utils/family";

/** A display somebody already uses never sees the welcome, even if it is older than the welcome. */
export default defineEventHandler(async () => {
  const [isDone, users, integrations, todoist] = await Promise.all([
    prisma.homeSetting.count({ where: { key: SETUP_DONE_KEY } }),
    prisma.user.count(),
    prisma.integration.count(),
    prisma.todoistConnection.count(),
  ]);
  return { isNeeded: !isDone && !users && !integrations && !todoist };
});
