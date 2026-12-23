"use client";

import { useEffect, useRef, useState } from "react";
import ByokKey from "./ByokKey";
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
    "min-w-24 rounded-lg border border-inputline bg-white px-2.5 py-2 font-bold text-ink";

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
        </div>
      )}
    </div>
  );
}
