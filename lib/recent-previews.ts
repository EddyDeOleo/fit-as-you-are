"use client";

import { useCallback, useSyncExternalStore } from "react";
import { DEMO_MODELS } from "@/lib/catalog";
import type { ColourProfile, StylePresentation } from "@/lib/colorimetry";

/**
 * Recent previews: generated try-on results persisted in localStorage so
 * they survive garment switches (including the assistant's "Try it on →"
 * deep-link) and navigation between /try-on, /collection, and /retailers.
 * Mirrors lib/saved.ts: cached snapshot, storage-event sync across tabs,
 * and a same-tab custom event. Only the most recent 8 entries are kept;
 * anything malformed in storage falls back to an empty history.
 */

/** Analyzed colorimetry saved with a preview so restoring it brings the
 *  person's own tone/palette back — never the previous demo model's. */
export type SavedColorimetry = {
  profileId: string;
  toneHex: string | null;
  toneLabel: string | null;
  presentation: StylePresentation;
  profile: ColourProfile;
};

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
  /** Catalog garment IDs worn in this preview (consumer entries). */
  garmentIds?: string[];
  /** Colorimetry analyzed for this preview's person (newer entries). */
  colorimetry?: SavedColorimetry;
};

/** Independent history per studio: shopper try-ons never leak into the
 *  retailer studio (and vice versa). */
export type RecentScope = "tryon" | "retailers";

const SCOPE_KEYS: Record<RecentScope, { history: string; active: string }> = {
  tryon: {
    history: "faya_recent_previews_tryon",
    active: "faya_recent_previews_tryon:active",
  },
  retailers: {
    history: "faya_recent_previews_retailers",
    active: "faya_recent_previews_retailers:active",
  },
};

const LEGACY_HISTORY_KEY = "faya.recent-previews.v1";
const LEGACY_ACTIVE_KEY = "faya.recent-previews.active.v1";

function historyEvent(scope: RecentScope): string {
  return `faya-recent-previews-changed:${scope}`;
}

/** One-time move of the pre-split shared history into the try-on scope. */
function migrateLegacyRecentsToTryOn(): void {
  try {
    const legacy = window.localStorage.getItem(LEGACY_HISTORY_KEY);
    if (!legacy) return;
    if (!window.localStorage.getItem(SCOPE_KEYS.tryon.history)) {
      window.localStorage.setItem(SCOPE_KEYS.tryon.history, legacy);
      const legacyActive = window.localStorage.getItem(LEGACY_ACTIVE_KEY);
      if (legacyActive) {
        window.localStorage.setItem(SCOPE_KEYS.tryon.active, legacyActive);
      }
    }
    window.localStorage.removeItem(LEGACY_HISTORY_KEY);
    window.localStorage.removeItem(LEGACY_ACTIVE_KEY);
  } catch {
    // Storage unavailable: nothing to migrate.
  }
}

if (typeof window !== "undefined") migrateLegacyRecentsToTryOn();

export const MAX_RECENT_PREVIEWS = 8;

const EMPTY: RecentPreview[] = [];
const historyCaches: Record<
  RecentScope,
  { raw: string | null | undefined; value: RecentPreview[] }
> = {
  tryon: { raw: undefined, value: EMPTY },
  retailers: { raw: undefined, value: EMPTY },
};
const activeCaches: Record<
  RecentScope,
  { raw: string | null | undefined; value: string | null }
> = {
  tryon: { raw: undefined, value: null },
  retailers: { raw: undefined, value: null },
};

/**
 * Validate and normalize a stored entry. Entries saved before the
 * before/after/model fields existed are migrated: the result URL doubles
 * as the after image, and the demo model is recovered from the saved
 * model caption (e.g. "Prosthetic leg") together with that model's own
 * photo as the before image — so even legacy entries restore as a matched
 * pair and never borrow the currently selected sidebar model.
 */
function normalizeColorimetry(value: unknown): SavedColorimetry | undefined {
  if (typeof value !== "object" || value === null) return undefined;
  const saved = value as Record<string, unknown>;
  if (typeof saved.profileId !== "string" || saved.profileId.length === 0) {
    return undefined;
  }
  const profile = saved.profile as Record<string, unknown> | null;
  if (
    typeof profile !== "object" ||
    profile === null ||
    typeof profile.title !== "string" ||
    !Array.isArray(profile.best) ||
    !Array.isArray(profile.avoid) ||
    !Array.isArray(profile.pieces)
  ) {
    return undefined;
  }
  return {
    profileId: saved.profileId,
    toneHex: typeof saved.toneHex === "string" ? saved.toneHex : null,
    toneLabel: typeof saved.toneLabel === "string" ? saved.toneLabel : null,
    presentation:
      saved.presentation === "masculine" || saved.presentation === "feminine"
        ? saved.presentation
        : "ambiguous",
    profile: profile as unknown as ColourProfile,
  };
}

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
  const modelLabel = typeof item.modelLabel === "string" ? item.modelLabel : "";
  const legacyModel =
    typeof item.modelId === "string" && item.modelId.length > 0
      ? DEMO_MODELS.find((model) => model.id === item.modelId)
      : DEMO_MODELS.find((model) => model.caption === modelLabel);
  return {
    id: item.id,
    resultUrl: item.resultUrl,
    garmentLabel,
    modelLabel,
    beforeImageUrl:
      typeof item.beforeImageUrl === "string" && item.beforeImageUrl.length > 0
        ? item.beforeImageUrl
        : (legacyModel?.imageSrc ?? ""),
    afterImageUrl:
      typeof item.afterImageUrl === "string" && item.afterImageUrl.length > 0
        ? item.afterImageUrl
        : item.resultUrl,
    modelId:
      typeof item.modelId === "string" && item.modelId.length > 0
        ? item.modelId
        : (legacyModel?.id ?? null),
    garmentName,
    garmentIds: Array.isArray(item.garmentIds)
      ? item.garmentIds.filter(
          (id): id is string => typeof id === "string" && id.length > 0,
        )
      : undefined,
    colorimetry: normalizeColorimetry(item.colorimetry),
  };
}

function subscribeRecentPreviews(scope: RecentScope, onChange: () => void) {
  const eventName = historyEvent(scope);
  window.addEventListener("storage", onChange);
  window.addEventListener(eventName, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(eventName, onChange);
  };
}

function getHistorySnapshot(scope: RecentScope): RecentPreview[] {
  const cache = historyCaches[scope];
  try {
    const raw = window.localStorage.getItem(SCOPE_KEYS[scope].history);
    if (raw === cache.raw) return cache.value;
    cache.raw = raw;
    if (!raw) {
      cache.value = EMPTY;
    } else {
      const parsed: unknown = JSON.parse(raw);
      cache.value = Array.isArray(parsed)
        ? parsed
            .map(normalizeRecentPreview)
            .filter((item): item is RecentPreview => item !== null)
            .slice(0, MAX_RECENT_PREVIEWS)
        : EMPTY;
    }
    return cache.value;
  } catch {
    return EMPTY;
  }
}

function getActiveSnapshot(scope: RecentScope): string | null {
  const cache = activeCaches[scope];
  try {
    const raw = window.localStorage.getItem(SCOPE_KEYS[scope].active);
    if (raw === cache.raw) return cache.value;
    cache.raw = raw;
    cache.value = raw && raw.length > 0 ? raw : null;
    return cache.value;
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

export function useRecentPreviews(scope: RecentScope): {
  items: RecentPreview[];
  activeId: string | null;
} {
  const subscribe = useCallback(
    (onChange: () => void) => subscribeRecentPreviews(scope, onChange),
    [scope],
  );
  const getItems = useCallback(() => getHistorySnapshot(scope), [scope]);
  const getActive = useCallback(() => getActiveSnapshot(scope), [scope]);
  const items = useSyncExternalStore(subscribe, getItems, getServerHistorySnapshot);
  const activeId = useSyncExternalStore(subscribe, getActive, getServerActiveSnapshot);
  return { items, activeId };
}

/** Fresh read for one-shot effects (e.g. restoring the active preview). */
export function getRecentPreviewsSnapshot(scope: RecentScope): {
  items: RecentPreview[];
  activeId: string | null;
} {
  return { items: getHistorySnapshot(scope), activeId: getActiveSnapshot(scope) };
}

export function updateRecentPreviews(
  scope: RecentScope,
  update: (prev: {
    items: RecentPreview[];
    activeId: string | null;
  }) => { items: RecentPreview[]; activeId: string | null },
): void {
  const next = update(getRecentPreviewsSnapshot(scope));
  const items = next.items.slice(0, MAX_RECENT_PREVIEWS);
  try {
    window.localStorage.setItem(SCOPE_KEYS[scope].history, JSON.stringify(items));
    if (next.activeId) {
      window.localStorage.setItem(SCOPE_KEYS[scope].active, next.activeId);
    } else {
      window.localStorage.removeItem(SCOPE_KEYS[scope].active);
    }
  } catch {
    // Storage unavailable: history simply won't persist across reloads.
  }
  window.dispatchEvent(new Event(historyEvent(scope)));
}
