import type { H3Event } from "h3";

import prisma from "~/lib/prisma";

import { createChallenge, createNonce, getSignInReturn } from "./signIn";

export const TODOIST_CALLBACK_PATH = "/api/todoist/callback";

const APP_KEY = "todoist-app";
const SCOPES = ["data:read_write", "data:delete"];
const ATTEMPT_MS = 10 * 60_000;
const REQUEST_TIMEOUT_MS = 20_000;

type Attempt = { verifier: string; clientId: string; redirectUri: string; expiresAt: number };
type TokenResponse = { access_token: string; refresh_token?: string; expires_in?: number; scope?: string };
export type TodoistTokens = { token: string; refreshToken: string | null; clientId: string; expiresAt: Date | null };

const attempts = new Map<string, Attempt>();

export function getTodoistCookieName(nonce: string) {
  return `todoist_state_${nonce}`;
}

/** Todoist lets an app introduce itself, so nobody needs a developer account. */
async function getClientId(redirectUri: string) {
  const saved = await prisma.homeSetting.findUnique({ where: { key: APP_KEY } });
  const app = saved?.value as { clientId?: string; redirectUri?: string } | undefined;
  if (app?.clientId && app.redirectUri === redirectUri)
    return app.clientId;
  const { client_id: clientId } = await $fetch<{ client_id: string }>(`${useRuntimeConfig().todoistOauthUrl}/register`, {
    method: "POST",
    body: {
      client_name: "Skylite wall display",
      redirect_uris: [redirectUri],
      scope: SCOPES.join(" "),
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      token_endpoint_auth_method: "none",
    },
    timeout: REQUEST_TIMEOUT_MS,
    retry: 0,
  });
  const value = { clientId, redirectUri };
  await prisma.homeSetting.upsert({ where: { key: APP_KEY }, create: { key: APP_KEY, value }, update: { value } });
  return clientId;
}

export async function startTodoistSignIn(event: H3Event) {
  const { redirectUri, returnTo } = await getSignInReturn(event, TODOIST_CALLBACK_PATH);
  const clientId = await getClientId(redirectUri).catch(() => {
    throw createError({ statusCode: 502, message: "Todoist could not be reached. Please try again." });
  });
  const nonce = createNonce();
  const verifier = createNonce();
  const now = Date.now();
  for (const [key, attempt] of attempts) {
    if (attempt.expiresAt < now)
      attempts.delete(key);
  }
  attempts.set(nonce, { verifier, clientId, redirectUri, expiresAt: now + ATTEMPT_MS });
  setCookie(event, getTodoistCookieName(nonce), "1", {
    path: TODOIST_CALLBACK_PATH,
    maxAge: ATTEMPT_MS / 1000,
    sameSite: "lax",
    httpOnly: true,
    secure: returnTo.startsWith("https:"),
  });
  const query = new URLSearchParams({
    client_id: clientId,
    scope: SCOPES.join(","),
    state: JSON.stringify({ nonce, returnTo }),
    response_type: "code",
    redirect_uri: redirectUri,
    code_challenge: createChallenge(verifier),
    code_challenge_method: "S256",
  });
  return `${useRuntimeConfig().todoistAuthorizeUrl}?${query}`;
}

/** Each sign-in can be finished once, and only in the browser that started it. */
export function takeTodoistAttempt(nonce: string) {
  const attempt = attempts.get(nonce);
  attempts.delete(nonce);
  return attempt && attempt.expiresAt >= Date.now() ? attempt : null;
}

async function requestTokens(clientId: string, fields: Record<string, string>) {
  const response = await $fetch<TokenResponse>(`${useRuntimeConfig().todoistOauthUrl}/access_token`, {
    method: "POST",
    body: new URLSearchParams({ client_id: clientId, ...fields }),
    timeout: REQUEST_TIMEOUT_MS,
    retry: 0,
  });
  return {
    scopes: response.scope?.split(/[\s,]+/) ?? [],
    tokens: {
      token: response.access_token,
      refreshToken: response.refresh_token ?? null,
      clientId,
      expiresAt: response.refresh_token && response.expires_in
        ? new Date(Date.now() + response.expires_in * 1000)
        : null,
    } satisfies TodoistTokens,
  };
}

export async function finishTodoistSignIn(code: string, attempt: Attempt) {
  try {
    const { tokens, scopes } = await requestTokens(attempt.clientId, {
      grant_type: "authorization_code",
      code,
      redirect_uri: attempt.redirectUri,
      code_verifier: attempt.verifier,
    });
    return scopes.length && !scopes.includes("data:read_write") ? "read_only" as const : tokens;
  }
  catch (error) {
    // Todoist may have forgotten this display; introduce it again next time.
    await prisma.homeSetting.deleteMany({ where: { key: APP_KEY } });
    throw error;
  }
}

export async function refreshTodoistTokens(clientId: string, refreshToken: string) {
  return (await requestTokens(clientId, { grant_type: "refresh_token", refresh_token: refreshToken })).tokens;
}
