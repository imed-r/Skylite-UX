import { disconnectTodoist, getTodoistStatus } from "../../utils/todoistSync";

export default defineEventHandler(async () => {
  await disconnectTodoist();
  return getTodoistStatus();
});
