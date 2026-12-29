import { getAppTimezone } from "../../../app/lib/appTimezone";

export default defineEventHandler(() => ({ timezone: getAppTimezone() }));
