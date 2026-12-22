const CONSENT_KEY = "faya.consent.v1";

export function hasStoredConsent(): boolean {
  try {
    return window.localStorage.getItem(CONSENT_KEY) !== null;
  } catch {
    return false;
  }
}

export function storeConsent(): void {
  try {
    window.localStorage.setItem(CONSENT_KEY, new Date().toISOString());
  } catch {
    // Storage unavailable (private mode etc.): consent simply won't persist,
    // and the notice will show again next visit. Never block try-on silently.
  }
}

export function clearStoredConsent(): void {
  try {
    window.localStorage.removeItem(CONSENT_KEY);
  } catch {
    // Nothing to clear if storage is unavailable.
  }
}
