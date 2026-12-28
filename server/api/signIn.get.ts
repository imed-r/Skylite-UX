import { getGoogleApp, isRelayReady } from "../utils/signIn";

const LOOPBACK = new Set(["localhost", "127.0.0.1"]);

/** Which ways of connecting work from this device right now. */
export default defineEventHandler(async (event) => {
  const { protocol, hostname } = getRequestURL(event);
  const isReady = protocol === "https:" || LOOPBACK.has(hostname) || await isRelayReady();
  return { todoist: isReady, google: isReady && Boolean(await getGoogleApp()) };
});
