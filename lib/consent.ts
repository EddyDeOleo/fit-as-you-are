const CONSENT_KEY = "faya.consent.v1";

function notifyConsentChanged(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("faya:consent-changed"));
  }
}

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
    notifyConsentChanged();
  } catch {
    // Storage unavailable (private mode etc.): consent simply won't persist,
    // and the notice will show again next visit. Never block try-on silently.
  }
}

export function clearStoredConsent(): void {
  try {
    window.localStorage.removeItem(CONSENT_KEY);
    notifyConsentChanged();
  } catch {
    // Nothing to clear if storage is unavailable.
  }
}
