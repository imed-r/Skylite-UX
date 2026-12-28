import { createError, defineEventHandler } from "h3";

import { GOOGLE_OAUTH_CALLBACK_PATH } from "~/integrations/google_calendar/types";
import prisma from "~/lib/prisma";
import { integrationNeedsReauth } from "~/types/integrations";

import { startGoogleSignIn } from "../../../utils/googleSignIn";
import { getGoogleApp, getSignInReturn } from "../../../utils/signIn";

/** Starts a Google sign-in without asking anyone for client IDs. */
export default defineEventHandler(async (event) => {
  const app = await getGoogleApp();
  if (!app)
    throw createError({ statusCode: 409, message: "Google sign-in has not been set up on this display" });
  await getSignInReturn(event, GOOGLE_OAUTH_CALLBACK_PATH); // fails before anything is saved

  const existing = await prisma.integration.findMany({ where: { service: "google" }, orderBy: { createdAt: "asc" } });
  // Finish or renew one that needs it before adding another account
  const integration = existing.find(item => !item.apiKey || integrationNeedsReauth(item))
    ?? await prisma.integration.create({
      data: {
        name: existing.length ? `Google Calendar ${existing.length + 1}` : "Google Calendar",
        types: ["calendar"],
        service: "google",
        enabled: true,
        settings: { ...app, needsReauth: true },
      },
    });
  return { url: await startGoogleSignIn(event, integration.id) };
});
