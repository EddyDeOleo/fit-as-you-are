/**
 * Accessibility settings contract, shared by the Accessibility Menu (client)
 * and the /api/a11y-agent route (server). Persisted in localStorage and
 * applied as classes on <html> so app-wide CSS can react.
 */

export const A11Y_KEYS = [
  "seizureSafe",
  "vision",
  "dyslexia",
  "adhd",
  "motor",
  "colorBlindness",
  "readAloud",
  "audioStylist",
] as const;

export type A11yKey = (typeof A11Y_KEYS)[number];
export type A11ySettings = Record<A11yKey, boolean>;

export const DEFAULT_A11Y_SETTINGS: A11ySettings = {
  seizureSafe: false,
  vision: false,
  dyslexia: false,
  adhd: false,
  motor: false,
  colorBlindness: false,
  readAloud: false,
  audioStylist: false,
};

const KEY_TO_CLASS: Record<A11yKey, string> = {
  seizureSafe: "a11y-seizure-safe",
  vision: "a11y-vision",
  dyslexia: "a11y-dyslexia",
  adhd: "a11y-adhd",
  motor: "a11y-motor",
  colorBlindness: "a11y-color-blindness",
  readAloud: "a11y-read-aloud",
  audioStylist: "a11y-audio-stylist",
};

/** Keep only known keys with boolean values; everything else is dropped. */
export function sanitizeSettings(input: unknown): Partial<A11ySettings> {
  if (!input || typeof input !== "object") return {};
  const out: Partial<A11ySettings> = {};
  for (const key of A11Y_KEYS) {
    const value = (input as Record<string, unknown>)[key];
    if (typeof value === "boolean") out[key] = value;
  }
  return out;
}

export function mergeSettings(
  current: A11ySettings,
  patch: Partial<A11ySettings>,
): A11ySettings {
  return { ...current, ...sanitizeSettings(patch) };
}

const STORAGE_KEY = "faya.a11y.v1";
export const A11Y_SETTINGS_EVENT = "faya-a11y-changed";

let cacheRaw: string | null | undefined;
let cacheValue: A11ySettings = { ...DEFAULT_A11Y_SETTINGS };

export function loadStoredSettings(): A11ySettings {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === cacheRaw) return cacheValue;
    cacheRaw = raw;
    cacheValue = raw
      ? mergeSettings(
          DEFAULT_A11Y_SETTINGS,
          sanitizeSettings(JSON.parse(raw) as unknown),
        )
      : { ...DEFAULT_A11Y_SETTINGS };
    return cacheValue;
  } catch {
    return cacheValue;
  }
}

export function storeSettings(settings: A11ySettings): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Storage unavailable: settings simply won't persist across reloads.
  }
  window.dispatchEvent(new Event(A11Y_SETTINGS_EVENT));
}

export function applySettingsToDocument(settings: A11ySettings): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  for (const key of A11Y_KEYS) {
    root.classList.toggle(KEY_TO_CLASS[key], settings[key]);
  }
}
