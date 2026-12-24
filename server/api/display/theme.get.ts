import prisma from "~/lib/prisma";

import { resolveTheme } from "../../../app/lib/themes";
import { DISPLAY_THEME_KEY } from "../../utils/family";

export default defineEventHandler(async () => {
  const setting = await prisma.homeSetting.findUnique({ where: { key: DISPLAY_THEME_KEY } });
  return { theme: resolveTheme(setting?.value) };
});
