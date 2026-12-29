import { consola } from "consola";

import prisma from "~/lib/prisma";
import { setBrowserTimezone, setTimezoneRegistered } from "~/types/global";
import { isValidTimezone } from "~/types/ui";

import { getAppTimezone } from "../../app/lib/appTimezone";
import { HOME_LOCATION_KEY, parseLocation } from "./home";

let loading: Promise<void> | null = null;

/** Every date in the app follows this, including plain JavaScript dates in rendered pages. */
function applyTimezone(timezone: string) {
  // eslint-disable-next-line node/no-process-env
  process.env.TZ = timezone;
  setBrowserTimezone(timezone);
  setTimezoneRegistered(true);
}

async function readTimezone() {
  const setting = await prisma.homeSetting.findUnique({ where: { key: HOME_LOCATION_KEY } });
  const timezone = parseLocation(setting?.value)?.timezone;
  if (timezone)
    applyTimezone(timezone);
}

/** The time zone of the weather location; until one is chosen, the one the display was set up with. */
export function loadTimezone() {
  loading ??= readTimezone().catch((error) => {
    loading = null;
    consola.warn("Timezone: Could not be read:", error);
  });
  return loading;
}

/**
 * A due date is stored as midnight at home. Moving the clock would put it on another day, so due
 * dates move along; what Todoist was last told moves too, or it would look like a change.
 */
export async function saveLocation(location: NonNullable<ReturnType<typeof parseLocation>>) {
  await loadTimezone();
  const before = getAppTimezone();
  const after = location.timezone ?? before;
  const value = { ...location };
  await prisma.$transaction(async (tx) => {
    await tx.homeSetting.upsert({
      where: { key: HOME_LOCATION_KEY },
      create: { key: HOME_LOCATION_KEY, value },
      update: { value },
    });
    if (after === before || !isValidTimezone(before))
      return;
    await tx.$executeRaw`UPDATE todos SET "dueDate" = "dueDate" AT TIME ZONE 'UTC' AT TIME ZONE ${before}::text AT TIME ZONE ${after}::text AT TIME ZONE 'UTC' WHERE "dueDate" IS NOT NULL`;
    await tx.$executeRaw`UPDATE todoist_links SET "dueAt" = "dueAt" AT TIME ZONE 'UTC' AT TIME ZONE ${before}::text AT TIME ZONE ${after}::text AT TIME ZONE 'UTC' WHERE "dueAt" IS NOT NULL`;
  });
  if (after !== before)
    applyTimezone(after);
}
