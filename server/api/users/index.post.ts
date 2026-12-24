import prisma from "~/lib/prisma";

import { normalizeUserColor } from "../../utils/normalizeUserColor";

export default defineEventHandler(async (event) => {
  try {
    const body = await readBody(event);

    return await prisma.user.create({
      data: {
        name: body.name,
        email: body.email && body.email.trim() ? body.email.trim() : null,
        avatar: body.avatar || null,
        color: body.color ? normalizeUserColor(body.color) : null,
      },
    });
  }
  catch (error) {
    throw createError({
      statusCode: 500,
      message: `Failed to create user: ${error}`,
    });
  }
});
