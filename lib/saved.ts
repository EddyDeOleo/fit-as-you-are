"use client";

import { useSyncExternalStore } from "react";

/** Saved looks: garment IDs persisted in localStorage, shared between the
 *  home featured row, the collection grid, and the header count badge. */

const SAVED_KEY = "faya.saved.v1";
const SAVED_EVENT = "faya-saved-changed";

const EMPTY: string[] = [];
let cacheRaw: string | null | undefined;
let cacheValue: string[] = EMPTY;

function subscribeSaved(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(SAVED_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(SAVED_EVENT, onChange);
  };
}

function getSavedSnapshot(): string[] {
  try {
    const raw = window.localStorage.getItem(SAVED_KEY);
    if (raw === cacheRaw) return cacheValue;
    cacheRaw = raw;
    if (!raw) {
      cacheValue = EMPTY;
    } else {
      const parsed: unknown = JSON.parse(raw);
      cacheValue = Array.isArray(parsed)
        ? parsed.filter((item): item is string => typeof item === "string")
        : EMPTY;
    }
    return cacheValue;
  } catch {
    return EMPTY;
  }
}

function getServerSnapshot(): string[] {
  return EMPTY;
}

export function useSavedIds(): string[] {
  return useSyncExternalStore(subscribeSaved, getSavedSnapshot, getServerSnapshot);
}

export function toggleSavedId(id: string): void {
  const current = getSavedSnapshot();
  const next = current.includes(id)
    ? current.filter((item) => item !== id)
    : [...current, id];
  try {
    window.localStorage.setItem(SAVED_KEY, JSON.stringify(next));
  } catch {
    // Storage unavailable: the toggle simply won't persist across reloads.
  }
  window.dispatchEvent(new Event(SAVED_EVENT));
}
