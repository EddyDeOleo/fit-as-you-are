"use client";

import { useSyncExternalStore } from "react";

/** Display locale: interface language preference + price currency, shared
 *  between the footer selectors and every localized price. Persisted in
 *  localStorage; mirrors the saved-looks store pattern in lib/saved.ts. */

export type Language = "en" | "es";
export type Currency = "USD" | "DOP" | "EUR" | "MXN";

export const CURRENCIES: Currency[] = ["USD", "EUR", "MXN", "DOP"];
export const LANGUAGES: { value: Language; label: string }[] = [
  { value: "en", label: "EN" },
  { value: "es", label: "ES" },
];

/** Approximate display rates from USD — for orientation, not checkout. */
const RATES_PER_USD: Record<Currency, number> = {
  USD: 1,
  EUR: 0.92,
  MXN: 17.5,
  DOP: 59,
};

const LANG_KEY = "faya.locale.lang";
const CURRENCY_KEY = "faya.locale.currency";
const LOCALE_EVENT = "faya-locale-changed";

export type LocaleState = { lang: Language; currency: Currency };

const DEFAULTS: LocaleState = { lang: "en", currency: "USD" };
let cacheKey: string | null | undefined;
let cacheValue: LocaleState = DEFAULTS;

function subscribeLocale(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(LOCALE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(LOCALE_EVENT, onChange);
  };
}

function getLocaleSnapshot(): LocaleState {
  try {
    const lang = window.localStorage.getItem(LANG_KEY);
    const currency = window.localStorage.getItem(CURRENCY_KEY);
    const key = `${lang ?? ""}|${currency ?? ""}`;
    if (key === cacheKey) return cacheValue;
    cacheKey = key;
    cacheValue = {
      lang: lang === "es" ? "es" : "en",
      currency:
        currency === "EUR" || currency === "MXN" || currency === "DOP"
          ? currency
          : "USD",
    };
    return cacheValue;
  } catch {
    return DEFAULTS;
  }
}

function getServerSnapshot(): LocaleState {
  return DEFAULTS;
}

function writeLocale(patch: Partial<LocaleState>) {
  try {
    if (patch.lang) window.localStorage.setItem(LANG_KEY, patch.lang);
    if (patch.currency) window.localStorage.setItem(CURRENCY_KEY, patch.currency);
  } catch {
    // Storage unavailable: the choice simply won't persist across reloads.
  }
  window.dispatchEvent(new Event(LOCALE_EVENT));
}

export function useLocale(): LocaleState & {
  setLanguage: (lang: Language) => void;
  setCurrency: (currency: Currency) => void;
} {
  const state = useSyncExternalStore(subscribeLocale, getLocaleSnapshot, getServerSnapshot);
  return {
    ...state,
    setLanguage: (lang) => writeLocale({ lang }),
    setCurrency: (currency) => writeLocale({ currency }),
  };
}

/** Localized display price for a USD whole-dollar catalog price. */
export function formatPrice(usd: number, currency: Currency, lang: Language = "en"): string {
  const converted = Math.round(usd * RATES_PER_USD[currency]);
  try {
    return new Intl.NumberFormat(lang === "es" ? "es" : "en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(converted);
  } catch {
    return `$${converted}`;
  }
}
