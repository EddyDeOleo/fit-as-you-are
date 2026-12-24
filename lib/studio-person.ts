"use client";

import { useSyncExternalStore } from "react";
import { DEMO_MODELS } from "@/lib/catalog";
import type { PersonSource } from "@/lib/mode";

/**
 * The studio's demo-model choice, persisted in localStorage so loading a
 * new garment (e.g. the assistant's "Try it on →") or navigating between
 * studio pages doesn't unselect the model. An uploaded photo itself can't
 * be persisted, so callers only restore the demo source from storage.
 */

const PERSON_KEY = "faya.studio-person.v1";
const PERSON_EVENT = "faya-studio-person-changed";

let cacheRaw: string | null | undefined;
let cacheValue: StoredPersonChoice | null = null;

function subscribePersonChoice(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(PERSON_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(PERSON_EVENT, onChange);
  };
}

function parsePersonChoice(raw: string | null): StoredPersonChoice | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return null;
    const choice = parsed as Record<string, unknown>;
    if (
      typeof choice.demoId !== "string" ||
      !DEMO_MODELS.some((model) => model.id === choice.demoId)
    ) {
      return null;
    }
    return {
      demoId: choice.demoId,
      source: choice.source === "demo" ? "demo" : "upload",
    };
  } catch {
    return null;
  }
}

function getPersonSnapshot(): StoredPersonChoice | null {
  try {
    const raw = window.localStorage.getItem(PERSON_KEY);
    if (raw === cacheRaw) return cacheValue;
    cacheRaw = raw;
    cacheValue = parsePersonChoice(raw);
    return cacheValue;
  } catch {
    return null;
  }
}

function getServerPersonSnapshot(): StoredPersonChoice | null {
  return null;
}

/** The persisted demo-model choice (null on the server / when unset). */
export function useStoredPersonChoice(): StoredPersonChoice | null {
  return useSyncExternalStore(
    subscribePersonChoice,
    getPersonSnapshot,
    getServerPersonSnapshot,
  );
}

export type StoredPersonChoice = {
  demoId: string;
  source: PersonSource;
};

export function loadStoredPersonChoice(): StoredPersonChoice | null {
  try {
    return parsePersonChoice(window.localStorage.getItem(PERSON_KEY));
  } catch {
    return null;
  }
}

export function storePersonChoice(choice: StoredPersonChoice): void {
  try {
    window.localStorage.setItem(PERSON_KEY, JSON.stringify(choice));
  } catch {
    // Storage unavailable: the choice simply won't persist across reloads.
  }
  window.dispatchEvent(new Event(PERSON_EVENT));
}
