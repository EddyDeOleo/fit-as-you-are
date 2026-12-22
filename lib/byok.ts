/** Bring-your-own-key (BYOK) storage for judges: a visitor may supply their
 *  own Clothsy AI key for try-ons. It lives only in sessionStorage (this tab
 *  session) — never localStorage, never logged — and is sent to our own
 *  server as the `x-clothsy-api-key` header, where it is used for that
 *  request only and never stored server-side. */

export const BYOK_SESSION_KEY = "faya.clothsy.key";
export const BYOK_HEADER = "x-clothsy-api-key";

export function getStoredClothsyKey(): string {
  if (typeof window === "undefined") return "";
  try {
    return window.sessionStorage.getItem(BYOK_SESSION_KEY) ?? "";
  } catch {
    return "";
  }
}

export function storeClothsyKey(key: string): void {
  try {
    window.sessionStorage.setItem(BYOK_SESSION_KEY, key.trim());
  } catch {
    // Storage unavailable (e.g. private mode): the key simply won't persist.
  }
}

export function clearStoredClothsyKey(): void {
  try {
    window.sessionStorage.removeItem(BYOK_SESSION_KEY);
  } catch {
    // Nothing to clear.
  }
}

/** Headers for our own /api/tryon calls: the visitor's key when present. */
export function clothsyKeyHeaders(): Record<string, string> {
  const key = getStoredClothsyKey().trim();
  return key ? { [BYOK_HEADER]: key } : {};
}
