import type { H3Event } from "h3";

import { createError, setCookie } from "h3";

import type { GoogleOAuthState } from "~/integrations/google_calendar/types";

import {
  getGoogleOAuthStateCookieName,
  GOOGLE_OAUTH_CALLBACK_PATH,
} from "~/integrations/google_calendar/types";

import { beginGoogleOAuthAttempt } from "../integrations/google_calendar";
import { createNonce, getSignInReturn } from "./signIn";

const GOOGLE_OAUTH_AUTHORIZE_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_CALENDAR_SCOPE = "https://www.googleapis.com/auth/calendar";

/** Returns the Google page to open. Only the browser that asked can finish the sign-in. */
export async function startGoogleSignIn(event: H3Event, integrationId: string) {
  const { redirectUri, returnTo } = await getSignInReturn(event, GOOGLE_OAUTH_CALLBACK_PATH);
  const nonce = createNonce();

  const state: GoogleOAuthState = {
    integrationId,
    redirectUri,
    nonce,
    returnTo,
  };

  const started = await beginGoogleOAuthAttempt(nonce, { integrationId, redirectUri });
  if (!started) {
    throw createError({
      statusCode: 404,
      message: "Google Calendar integration not found",
    });
  }

  setCookie(event, getGoogleOAuthStateCookieName(nonce), nonce, {
    path: GOOGLE_OAUTH_CALLBACK_PATH,
    maxAge: 600,
    sameSite: "lax",
    httpOnly: true,
    secure: returnTo.startsWith("https:"),
  });

  const params = new URLSearchParams({
    client_id: started.clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: GOOGLE_CALENDAR_SCOPE,
    access_type: "offline",
    prompt: "consent",
    state: JSON.stringify(state),
  });

  return `${GOOGLE_OAUTH_AUTHORIZE_URL}?${params.toString()}`;
}
