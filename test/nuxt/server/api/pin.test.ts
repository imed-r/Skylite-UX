import { beforeEach, describe, expect, it, vi } from "vitest";

import { canForgetPin, hashPin, isPin, requirePin } from "../../../../server/utils/pin";

const { findUnique } = vi.hoisted(() => ({ findUnique: vi.fn() }));
vi.mock("~/lib/prisma", () => ({ default: { homeSetting: { findUnique } } }));

describe("settings PIN", () => {
  beforeEach(() => {
    findUnique.mockResolvedValue({ value: hashPin("4821") });
  });

  it("has four digits", () => {
    expect(isPin("0042")).toBe(true);
    for (const value of ["123", "12345", "12a4", 1234, null])
      expect(isPin(value)).toBe(false);
  });

  it("lets everyone in while there is none", async () => {
    findUnique.mockResolvedValue(null);
    await expect(requirePin(undefined)).resolves.toBeUndefined();
  });

  it("is stored unreadable", () => {
    expect(JSON.stringify(hashPin("4821"))).not.toContain("4821\"");
    expect(hashPin("4821").hash).not.toBe(hashPin("4821").hash);
  });

  it("pauses after five wrong tries, even for the right PIN", async () => {
    const now = 1_000_000;
    await expect(requirePin("4821", now)).resolves.toBeUndefined();
    for (let i = 0; i < 5; i++)
      await expect(requirePin("0000", now)).rejects.toMatchObject({ statusCode: 403 });
    await expect(requirePin("4821", now + 1000)).rejects.toMatchObject({ statusCode: 429 });
    await expect(requirePin("4821", now + 31_000)).resolves.toBeUndefined();
  });

  it("can be removed only shortly after a start", () => {
    expect(canForgetPin(60)).toBe(true);
    expect(canForgetPin(3600)).toBe(false);
  });
});
