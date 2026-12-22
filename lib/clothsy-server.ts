import { Clothsy } from "clothsy-ai";

/** Server-only. This module must never be imported by client components:
 *  the SDK throws in a browser by design, because the key lives here. */

export class TryOnNotConfiguredError extends Error {
  constructor() {
    super(
      "Live try-on is not configured yet. Add your real CLOTHSY_API_KEY to .env.local (server-side only), then restart the dev server.",
    );
    this.name = "TryOnNotConfiguredError";
  }
}

export function clothsyApiKey(): string | null {
  const key = process.env.CLOTHSY_API_KEY?.trim();
  if (!key || key.includes("PASTE_YOUR_KEY_HERE")) return null;
  return key;
}

/**
 * Build a client for one request. A visitor-supplied BYOK key wins over the
 * server env key; either way the key is used for that request only and is
 * never logged. With neither, live try-on is not configured.
 */
export function getClothsy(apiKeyOverride?: string): Clothsy {
  const apiKey = apiKeyOverride?.trim() || clothsyApiKey();
  if (!apiKey) throw new TryOnNotConfiguredError();
  return new Clothsy({ apiKey, timeoutMs: 60_000, maxRetries: 2 });
}
