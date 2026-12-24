import { createMockH3Event } from "~~/test/nuxt/mocks/h3Event";
import { useH3TestUtils } from "~~/test/nuxt/setup";
import { describe, expect, it, vi } from "vitest";

import prisma from "~/lib/__mocks__/prisma";
import handler from "~~/server/api/users/index.post";

const { defineEventHandler } = useH3TestUtils();

vi.mock("~/lib/prisma");

describe("pOST /api/users", () => {
  it("is registered as an event handler", () =>
    expect(defineEventHandler).toHaveBeenCalled());

  const createBaseRequestBody = () => ({
    name: "Test User",
  });

  describe("creates user successfully", () => {
    it.each([
      {
        name: "basic user",
        requestBody: (base: ReturnType<typeof createBaseRequestBody>) => base,
      },
      {
        name: "user with email",
        requestBody: (base: ReturnType<typeof createBaseRequestBody>) => ({
          ...base,
          email: "test@example.com",
        }),
      },
      {
        name: "user with avatar and color",
        requestBody: (base: ReturnType<typeof createBaseRequestBody>) => ({
          ...base,
          avatar: "avatar-url",
          color: "#FF0000",
        }),
        expectedColor: "#FF0000",
      },
      {
        name: "user with shorthand color expanded to longhand",
        requestBody: (base: ReturnType<typeof createBaseRequestBody>) => ({
          ...base,
          color: "#fff",
        }),
        expectedColor: "#ffffff",
      },
      {
        name: "user with trimmed email",
        requestBody: (base: ReturnType<typeof createBaseRequestBody>) => ({
          ...base,
          email: "  test@example.com  ",
        }),
      },
    ])("$name", async ({ requestBody, expectedColor }) => {
      const request = requestBody(createBaseRequestBody()) as {
        name: string;
        email?: string;
        avatar?: string;
        color?: string;
      };
      const persistedColor = expectedColor ?? (request.color || null);

      const mockUser = {
        id: "user-123",
        name: request.name,
        email: request.email?.trim() || null,
        avatar: request.avatar || null,
        color: persistedColor,
        todoOrder: 0,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      prisma.user.create.mockResolvedValue(mockUser);

      const event = createMockH3Event({
        body: request,
      });

      const response = await handler(event);

      expect(prisma.user.create).toHaveBeenCalledWith({
        data: {
          name: request.name,
          email: request.email?.trim() || null,
          avatar: request.avatar || null,
          color: persistedColor,
        },
      });

      expect(response).toEqual(mockUser);
    });
  });

  describe("error handling", () => {
    it("handles database errors", async () => {
      prisma.user.create.mockRejectedValue(new Error("Database error"));

      const event = createMockH3Event({
        body: createBaseRequestBody(),
      });

      await expect(handler(event)).rejects.toThrow();
    });
  });
});
