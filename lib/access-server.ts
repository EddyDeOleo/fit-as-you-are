import { createHash, timingSafeEqual } from "node:crypto";

/** Server-only helpers for the judge/testing access gate. */

export const ACCESS_COOKIE = "faya_access";
const ACCESS_COOKIE_VALUE = "unlocked";

function digest(value: string): Buffer {
  return createHash("sha256").update(value).digest();
}

export function expectedAccessCode(): string | null {
  const code = process.env.JUDGE_ACCESS_CODE?.trim();
  return code ? code : null;
}

export function accessCodeMatches(candidate: string): boolean {
  const expected = expectedAccessCode();
  if (!expected) return false;
  return timingSafeEqual(digest(candidate), digest(expected));
}

export function isAccessCookieValid(value: string | undefined): boolean {
  if (!value) return false;
  return timingSafeEqual(digest(value), digest(ACCESS_COOKIE_VALUE));
}

export { ACCESS_COOKIE_VALUE };
