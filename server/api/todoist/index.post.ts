import { connectTodoist, getTodoistStatus } from "../../utils/todoistSync";

export default defineEventHandler(async (event) => {
  const body = await readBody(event);
  const token = typeof body?.token === "string" ? body.token.trim() : "";
  if (!/^[\w-]{20,200}$/.test(token))
    throw createError({ statusCode: 400, message: "That does not look like a Todoist API token" });
  await connectTodoist({ token });
  return getTodoistStatus();
});
