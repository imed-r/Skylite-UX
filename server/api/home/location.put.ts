import { saveLocation } from "../../utils/displayTimezone";
import { parseLocation } from "../../utils/home";

export default defineEventHandler(async (event) => {
  const location = parseLocation(await readBody(event));
  if (!location) {
    throw createError({
      statusCode: 400,
      message: "A valid location is required",
    });
  }

  await saveLocation(location);
  return location;
});
