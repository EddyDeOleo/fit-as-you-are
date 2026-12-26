"use client";

import { useCallback, useState, useSyncExternalStore } from "react";
import type { FormEvent } from "react";
import {
  BYOK_SESSION_KEY,
  clearStoredClothsyKey,
  storeClothsyKey,
} from "@/lib/byok";

/**
 * Optional BYOK field for the try-on studio: judges/visitors can bring their
 * own Clothsy AI key so try-ons run on their key instead of the site's.
 * The key is kept only in sessionStorage (this tab) and sent as a header to
 * our own server; it is never logged or persisted anywhere else.
 */
export default function ByokKey() {
  const [expanded, setExpanded] = useState(false);
  const [draft, setDraft] = useState("");
  const [version, setVersion] = useState(0);
  const subscribe = useCallback((onChange: () => void) => {
    window.addEventListener("storage", onChange);
    return () => window.removeEventListener("storage", onChange);
  }, []);
  // Re-read after same-tab save/clear via version; server snapshot is empty.
  void version;
  const storedKey = useSyncExternalStore(
    subscribe,
    () => {
      try {
        return window.sessionStorage.getItem(BYOK_SESSION_KEY) ?? "";
      } catch {
        return "";
      }
    },
    () => "",
  );
  const hasKey = storedKey.trim().length > 0;

  function handleSave(event: FormEvent) {
    event.preventDefault();
    const value = draft.trim();
    if (!value) return;
    storeClothsyKey(value);
    setDraft("");
    setVersion((v) => v + 1);
  }

  function handleClear() {
    clearStoredClothsyKey();
    setDraft("");
    setVersion((v) => v + 1);
  }

  return (
    <div className="rounded-xl border border-soft bg-white p-3 shadow-[0_1px_3px_rgba(25,20,16,0.06)]">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        aria-controls="byok-panel"
        className="flex w-full items-center justify-between gap-2 text-left text-sm font-bold"
      >
        <span>Use your own API key (optional)</span>
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className={`h-4 w-4 shrink-0 transition-transform duration-150 ${expanded ? "rotate-180" : ""}`}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {expanded && (
        <form id="byok-panel" onSubmit={handleSave} className="mt-3">
          <label htmlFor="byok-key-input" className="text-sm font-bold">
            Your Clothsy AI key
          </label>
          <input
            id="byok-key-input"
            type="password"
            name="clothsy-api-key"
            autoComplete="off"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={
              hasKey
                ? "Saved for this session — type to replace it"
                : "clothsy_live_…"
            }
            className="mt-1.5 w-full rounded-lg border border-inputline bg-white px-3 py-2 transition-colors duration-150 focus:border-[#6B5E3F]"
          />
          <p className="mt-1.5 text-sm text-muted">
            Stored only in this tab, never shared. Our server uses it for your
            try-ons instead of the site key, then forgets it.
          </p>
          <p aria-live="polite" className="mt-2 text-sm font-bold">
            {hasKey ? "A key is saved for this session." : "Using the site key."}
          </p>
          <div className="mt-2.5 flex gap-2">
            <button
              type="submit"
              disabled={!draft.trim()}
              className="rounded-lg bg-ink px-3.5 py-2 text-sm font-bold text-paper shadow-sm transition-colors duration-150 hover:bg-accent-deep disabled:cursor-not-allowed disabled:opacity-60"
            >
              Save key
            </button>
            {hasKey && (
              <button
                type="button"
                onClick={handleClear}
                className="rounded-lg border border-inputline bg-white px-3.5 py-2 text-sm font-bold shadow-sm transition-colors duration-150 hover:bg-stone"
              >
                Clear key
              </button>
            )}
          </div>
        </form>
      )}
    </div>
  );
}
