import { Buffer } from "node:buffer";
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

import prisma from "~/lib/prisma";

export const PIN_KEY = "settings-pin";

/** Unplugging the display is the way back in for someone who forgot the PIN. */
const FORGOTTEN_SECONDS = 10 * 60;
const MAX_WRONG = 5;
const LOCK_MS = 30_000;

let wrong = 0;
let lockedUntil = 0;

export function isPin(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}$/.test(value);
}

export function canForgetPin(uptimeSeconds = process.uptime()) {
  return uptimeSeconds < FORGOTTEN_SECONDS;
}

export function hashPin(pin: string, salt = randomBytes(16).toString("hex")) {
  return { salt, hash: scryptSync(pin, salt, 32).toString("hex") };
}

async function readPin() {
  const setting = await prisma.homeSetting.findUnique({ where: { key: PIN_KEY } });
  const value = setting?.value as { salt?: string; hash?: string } | null | undefined;
  return value?.salt && value.hash ? { salt: value.salt, hash: value.hash } : null;
}

export async function hasPin() {
  return Boolean(await readPin());
}

/** Keeps children out of Settings; it is not a login, and the rest of Skylite has none either. */
export async function requirePin(pin: unknown, now = Date.now()) {
  const saved = await readPin();
  if (!saved)
    return;
  if (now < lockedUntil)
    throw createError({ statusCode: 429, message: "Too many tries. Please wait half a minute." });
  if (isPin(pin) && timingSafeEqual(Buffer.from(hashPin(pin, saved.salt).hash), Buffer.from(saved.hash))) {
    wrong = 0;
    return;
  }
  wrong += 1;
  if (wrong >= MAX_WRONG) {
    wrong = 0;
    lockedUntil = now + LOCK_MS;
  }
  throw createError({ statusCode: 403, message: "That PIN isn't right." });
}
