import type { H3Event } from "h3";

import { createHash, randomBytes } from "node:crypto";

import prisma from "~/lib/prisma";

export const GOOGLE_APP_KEY = "google-app";

const RELAY_MARKER = "skylite-connect";
const RELAY_CHECK_MS = 10 * 60_000;
const LOOPBACK = new Set(["localhost", "127.0.0.1"]);

let relayCheckedAt = 0;

/** Whether the public page that passes sign-ins on to this display is online. */
export async function isRelayReady() {
  if (Date.now() - relayCheckedAt < RELAY_CHECK_MS)
    return true;
  const page = await $fetch<string>(useRuntimeConfig().signInRelayUrl, {
    responseType: "text",
    timeout: 5000,
    retry: 0,
  }).catch(() => "");
  if (!page.includes(RELAY_MARKER))
    return false;
  relayCheckedAt = Date.now();
  return true;
}

/**
 * Where Google or Todoist sends someone after signing in. They refuse plain addresses inside a
 * home network, so those go by way of the relay page.
 */
export async function getSignInReturn(event: H3Event, path: string) {
  const { protocol, hostname, origin } = getRequestURL(event);
  const returnTo = `${origin}${path}`;
  if (protocol === "https:" || LOOPBACK.has(hostname))
    return { redirectUri: returnTo, returnTo };
  if (!await isRelayReady()) {
    throw createError({
      statusCode: 503,
      message: "The sign-in page can't be reached right now. Check the internet connection and try again.",
    });
  }
  return { redirectUri: useRuntimeConfig().signInRelayUrl, returnTo };
}

export function createNonce() {
  return randomBytes(32).toString("hex");
}

export function createChallenge(verifier: string) {
  return createHash("sha256").update(verifier).digest("base64url");
}

/** The Google app people sign in through: set for this display, or the one already in use. */
export async function getGoogleApp() {
  const { googleClientId, googleClientSecret } = useRuntimeConfig();
  const [saved, integrations] = await Promise.all([
    prisma.homeSetting.findUnique({ where: { key: GOOGLE_APP_KEY } }),
    prisma.integration.findMany({ where: { service: "google" }, orderBy: { updatedAt: "desc" } }),
  ]);
  const candidates = [
    { clientId: googleClientId, clientSecret: googleClientSecret },
    ...integrations.map(integration => integration.settings),
    saved?.value,
  ] as ({ clientId?: unknown; clientSecret?: unknown } | null | undefined)[];
  for (const app of candidates) {
    if (typeof app?.clientId === "string" && app.clientId && typeof app.clientSecret === "string" && app.clientSecret)
      return { clientId: app.clientId, clientSecret: app.clientSecret };
  }
  return null;
}
