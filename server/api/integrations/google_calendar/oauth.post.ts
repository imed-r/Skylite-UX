import { createError, defineEventHandler, readBody } from "h3";

import prisma from "~/lib/prisma";

import { startGoogleSignIn } from "../../../utils/googleSignIn";

export default defineEventHandler(async (event) => {
  const body = await readBody(event);
  const integrationId = body?.integrationId;

  if (!integrationId || typeof integrationId !== "string") {
    throw createError({
      statusCode: 400,
      message: "integrationId is required",
    });
  }

  const integration = await prisma.integration.findFirst({
    where: {
      id: integrationId,
      types: { has: "calendar" },
      service: "google",
    },
  });

  if (!integration) {
    throw createError({
      statusCode: 404,
      message: "Google Calendar integration not found",
    });
  }

  return { url: await startGoogleSignIn(event, integrationId) };
});
