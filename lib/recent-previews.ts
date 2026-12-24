"use client";

import { useSyncExternalStore } from "react";

/**
 * Recent previews: generated try-on results persisted in localStorage so
 * they survive garment switches (including the assistant's "Try it on →"
 * deep-link) and navigation between /try-on, /collection, and /retailers.
 * Mirrors lib/saved.ts: cached snapshot, storage-event sync across tabs,
 * and a same-tab custom event. Only the most recent 8 entries are kept;
 * anything malformed in storage falls back to an empty history.
 */

export type RecentPreview = {
  id: string;
  resultUrl: string;
  garmentLabel: string;
  modelLabel: string;
  /** The exact "Before" image the preview was generated from. */
  beforeImageUrl: string;
  /** The exact "After" image (mirrors resultUrl for current entries). */
  afterImageUrl: string;
  /** Demo model the preview was generated on; null for uploaded photos. */
  modelId: string | null;
  garmentName: string;
};

const HISTORY_KEY = "faya.recent-previews.v1";
const ACTIVE_KEY = "faya.recent-previews.active.v1";
const HISTORY_EVENT = "faya-recent-previews-changed";

export const MAX_RECENT_PREVIEWS = 8;

const EMPTY: RecentPreview[] = [];
let cacheRaw: string | null | undefined;
let cacheValue: RecentPreview[] = EMPTY;
let activeCacheRaw: string | null | undefined;
let activeCacheValue: string | null = null;

/**
 * Validate and normalize a stored entry. Entries saved before the
 * before/after/model fields existed are migrated: the result URL doubles
 * as the after image, and the before/model are unknown (empty/null)
 * rather than guessed, so restoring one never invents a different person.
 */
function normalizeRecentPreview(value: unknown): RecentPreview | null {
  if (typeof value !== "object" || value === null) return null;
  const item = value as Record<string, unknown>;
  if (
    typeof item.id !== "string" ||
    item.id.length === 0 ||
    typeof item.resultUrl !== "string" ||
    item.resultUrl.length === 0
  ) {
    return null;
  }
  const garmentLabel =
    typeof item.garmentLabel === "string"
      ? item.garmentLabel
      : typeof item.garmentName === "string"
        ? item.garmentName
        : "";
  const garmentName =
    typeof item.garmentName === "string" && item.garmentName.length > 0
      ? item.garmentName
      : garmentLabel;
  return {
    id: item.id,
    resultUrl: item.resultUrl,
    garmentLabel,
    modelLabel: typeof item.modelLabel === "string" ? item.modelLabel : "",
    beforeImageUrl:
      typeof item.beforeImageUrl === "string" ? item.beforeImageUrl : "",
    afterImageUrl:
      typeof item.afterImageUrl === "string" && item.afterImageUrl.length > 0
        ? item.afterImageUrl
        : item.resultUrl,
    modelId:
      typeof item.modelId === "string" && item.modelId.length > 0
        ? item.modelId
        : null,
    garmentName,
  };
}

function subscribeRecentPreviews(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(HISTORY_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(HISTORY_EVENT, onChange);
  };
}

function getHistorySnapshot(): RecentPreview[] {
  try {
    const raw = window.localStorage.getItem(HISTORY_KEY);
    if (raw === cacheRaw) return cacheValue;
    cacheRaw = raw;
    if (!raw) {
      cacheValue = EMPTY;
    } else {
      const parsed: unknown = JSON.parse(raw);
      cacheValue = Array.isArray(parsed)
        ? parsed
            .map(normalizeRecentPreview)
            .filter((item): item is RecentPreview => item !== null)
            .slice(0, MAX_RECENT_PREVIEWS)
        : EMPTY;
    }
    return cacheValue;
  } catch {
    return EMPTY;
  }
}

function getActiveSnapshot(): string | null {
  try {
    const raw = window.localStorage.getItem(ACTIVE_KEY);
    if (raw === activeCacheRaw) return activeCacheValue;
    activeCacheRaw = raw;
    activeCacheValue = raw && raw.length > 0 ? raw : null;
    return activeCacheValue;
  } catch {
    return null;
  }
}

function getServerHistorySnapshot(): RecentPreview[] {
  return EMPTY;
}

function getServerActiveSnapshot(): string | null {
  return null;
}

export function useRecentPreviews(): {
  items: RecentPreview[];
  activeId: string | null;
} {
  const items = useSyncExternalStore(
    subscribeRecentPreviews,
    getHistorySnapshot,
    getServerHistorySnapshot,
  );
  const activeId = useSyncExternalStore(
    subscribeRecentPreviews,
    getActiveSnapshot,
    getServerActiveSnapshot,
  );
  return { items, activeId };
}

/** Fresh read for one-shot effects (e.g. restoring the active preview). */
export function getRecentPreviewsSnapshot(): {
  items: RecentPreview[];
  activeId: string | null;
} {
  return { items: getHistorySnapshot(), activeId: getActiveSnapshot() };
}

export function updateRecentPreviews(
  update: (prev: {
    items: RecentPreview[];
    activeId: string | null;
  }) => { items: RecentPreview[]; activeId: string | null },
): void {
  const next = update(getRecentPreviewsSnapshot());
  const items = next.items.slice(0, MAX_RECENT_PREVIEWS);
  try {
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(items));
    if (next.activeId) {
      window.localStorage.setItem(ACTIVE_KEY, next.activeId);
    } else {
      window.localStorage.removeItem(ACTIVE_KEY);
    }
  } catch {
    // Storage unavailable: history simply won't persist across reloads.
  }
  window.dispatchEvent(new Event(HISTORY_EVENT));
}
