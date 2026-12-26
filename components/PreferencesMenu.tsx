"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import ByokKey from "./ByokKey";
import { clearStoredConsent } from "@/lib/consent";
import { CURRENCIES, LANGUAGES, useLocale } from "@/lib/locale";
import type { Currency, Language } from "@/lib/locale";

/**
 * Header preferences popover (next to the favorites heart): display
 * language, price currency, and the optional BYOK key field. Language and
 * currency persist in localStorage via lib/locale; the key lives only in
 * sessionStorage via lib/byok.
 */
export default function PreferencesMenu() {
  const [open, setOpen] = useState(false);
  const { lang, currency, setLanguage, setCurrency } = useLocale();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [consentToast, setConsentToast] = useState(false);
  const [consentClosing, setConsentClosing] = useState(false);
  const consentTimerRef = useRef<number | undefined>(undefined);

  const closeConsentToast = useCallback(() => {
    setConsentClosing(true);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.clearTimeout(consentTimerRef.current);
    consentTimerRef.current = window.setTimeout(
      () => setConsentToast(false),
      reduced ? 0 : 300,
    );
  }, []);

  useEffect(() => {
    if (!consentToast) return;
    const t = window.setTimeout(closeConsentToast, 4200);
    return () => window.clearTimeout(t);
  }, [consentToast, closeConsentToast]);

  useEffect(() => () => window.clearTimeout(consentTimerRef.current), []);

  function handleResetConsent() {
    clearStoredConsent();
    setOpen(false);
    setConsentClosing(false);
    setConsentToast(true);
  }

  useEffect(() => {
    if (!open) return;
    panelRef.current?.querySelector<HTMLSelectElement>("select")?.focus();
    function onPointerDown(event: PointerEvent) {
      const panel = panelRef.current;
      const button = buttonRef.current;
      const target = event.target as Node;
      if (panel?.contains(target) || button?.contains(target)) return;
      setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setOpen(false);
      buttonRef.current?.focus();
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const selectClass =
    "min-w-24 rounded-lg border border-inputline bg-white px-2.5 py-2 font-bold text-ink transition-colors duration-150 focus:border-[#6B5E3F]";

  return (
    <div className="relative">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls="preferences-panel"
        aria-label="Settings — language, currency, and API key"
        className="rounded-full p-1.5 text-ink transition-colors duration-150 hover:text-accent-deep"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="h-5 w-5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M4 21v-7" />
          <path d="M4 10V3" />
          <path d="M12 21v-9" />
          <path d="M12 8V3" />
          <path d="M20 21v-5" />
          <path d="M20 12V3" />
          <path d="M1 14h6" />
          <path d="M9 8h6" />
          <path d="M17 16h6" />
        </svg>
      </button>

      {open && (
        <div
          ref={panelRef}
          id="preferences-panel"
          role="dialog"
          aria-label="Preferences"
          className="absolute right-0 top-[calc(100%+0.5rem)] z-50 w-[min(20rem,calc(100vw-2rem))] rounded-xl border border-soft bg-white p-4 shadow-xl"
        >
          <h2 className="font-display text-xl font-medium">Preferences</h2>
          <div className="mt-3 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <label htmlFor="pref-language" className="font-bold">
                Language
              </label>
              <select
                id="pref-language"
                value={lang}
                onChange={(e) => setLanguage(e.target.value as Language)}
                className={selectClass}
              >
                {LANGUAGES.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-center justify-between gap-3">
              <label htmlFor="pref-currency" className="font-bold">
                Currency
              </label>
              <select
                id="pref-currency"
                value={currency}
                onChange={(e) => setCurrency(e.target.value as Currency)}
                className={selectClass}
              >
                {CURRENCIES.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="mt-4 border-t border-soft pt-3">
            <ByokKey />
          </div>
          <div className="mt-4 border-t border-soft pt-3">
            <button
              type="button"
              onClick={handleResetConsent}
              className="text-xs font-medium text-[#6B655D] hover:text-[#1A1817] transition-colors"
            >
              Reset my consent choices
            </button>
          </div>
        </div>
      )}

      {consentToast &&
        createPortal(
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-20 left-4 right-4 z-[70] sm:left-auto sm:w-80"
          >
            <div
              className={`flex items-center gap-3 rounded-xl border border-[#E5E0D8] bg-white p-4 shadow-lg transition-opacity duration-300 motion-reduce:transition-none ${consentClosing ? "opacity-0" : "opacity-100"}`}
            >
              <p className="flex-1 font-bold text-[#1A1817]">Consent choices reset.</p>
              <button
                type="button"
                onClick={closeConsentToast}
                aria-label="Dismiss"
                className="shrink-0 rounded-md p-1 text-[#6B655D] transition-colors duration-150 hover:bg-[#F4F1EA] hover:text-[#1A1817]"
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  className="h-5 w-5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M18 6 6 18" />
                  <path d="m6 6 12 12" />
                </svg>
              </button>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
