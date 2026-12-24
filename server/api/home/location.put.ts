import prisma from "~/lib/prisma";

import { HOME_LOCATION_KEY, parseLocation } from "../../utils/home";

export default defineEventHandler(async (event) => {
  const location = parseLocation(await readBody(event));
  if (!location) {
    throw createError({
      statusCode: 400,
      message: "A valid location is required",
    });
  }

  await prisma.homeSetting.upsert({
    where: { key: HOME_LOCATION_KEY },
    create: { key: HOME_LOCATION_KEY, value: location },
    update: { value: location },
  });

  return location;
});
