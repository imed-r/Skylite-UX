import prisma from "~/lib/prisma";

import { isAfterDark } from "../../utils/daylight";
import { HOME_LOCATION_KEY, parseLocation } from "../../utils/home";

export default defineEventHandler(async () => {
  const setting = await prisma.homeSetting.findUnique({ where: { key: HOME_LOCATION_KEY } });
  return { dark: isAfterDark(new Date(), parseLocation(setting?.value)) };
});
