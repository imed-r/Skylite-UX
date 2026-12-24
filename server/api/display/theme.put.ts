import prisma from "~/lib/prisma";

import { isThemeId } from "../../../app/lib/themes";
import { DISPLAY_THEME_KEY } from "../../utils/family";

export default defineEventHandler(async (event) => {
  const theme: unknown = (await readBody(event))?.theme;
  if (!isThemeId(theme))
    throw createError({ statusCode: 400, message: "Unknown theme" });

  await prisma.homeSetting.upsert({
    where: { key: DISPLAY_THEME_KEY },
    create: { key: DISPLAY_THEME_KEY, value: theme },
    update: { value: theme },
  });
  return { theme };
});
