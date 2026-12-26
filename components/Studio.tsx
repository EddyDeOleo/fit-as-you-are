"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import type { DragEvent, ReactNode } from "react";
import AudioStylist from "./AudioStylist";
import { useAccess } from "./AccessProvider";
import BeforeAfter from "./BeforeAfter";
import GarmentPicker from "./GarmentPicker";
import type { PickerTarget } from "./GarmentPicker";
import ConsentNotice from "./ConsentNotice";
import PersonPicker from "./PersonPicker";
import RetailerGarment from "./RetailerGarment";

import { DEMO_MODELS, GARMENTS, SLOT_LABELS, outfitSpeechScript } from "@/lib/catalog";
import {
  analyzePhotoTone,
  notifyColourMatch,
  presentationForDemoModel,
  profileForDemoModel,
  skinToneForDemoModel,
} from "@/lib/colorimetry";
import type { Garment, GarmentSlot } from "@/lib/catalog";
import {
  A11Y_SETTINGS_EVENT,
  DEFAULT_A11Y_SETTINGS,
  loadStoredSettings,
} from "@/lib/a11y";
import { clothsyKeyHeaders } from "@/lib/byok";
import { formatPrice, useLocale } from "@/lib/locale";
import { toggleSavedId, useSavedIds } from "@/lib/saved";
import {
  getRecentPreviewsSnapshot,
  updateRecentPreviews,
  useRecentPreviews,
} from "@/lib/recent-previews";
import type { SavedColorimetry } from "@/lib/recent-previews";
import { hasStoredConsent, storeConsent } from "@/lib/consent";
import { fileToDataUrl, shrinkImage } from "@/lib/image";
import type { Mode, PersonSource } from "@/lib/mode";

type Phase = "idle" | "working" | "success" | "error";

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function newRequestId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `faya-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

function deadlineFromNow(windowMs: number): number {
  return Date.now() + windowMs;
}

function nowMs(): number {
  return Date.now();
}

const SMALL_SCREEN_QUERY = "(max-width: 1023px)";

function subscribeSmallScreen(onChange: () => void) {
  const query = window.matchMedia(SMALL_SCREEN_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function getSmallScreenSnapshot() {
  return window.matchMedia(SMALL_SCREEN_QUERY).matches;
}

function subscribeA11ySettings(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(A11Y_SETTINGS_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(A11Y_SETTINGS_EVENT, onChange);
  };
}

/** Map raw fetch/API errors to friendly messages — never surface raw
 *  technical strings like "Failed to fetch" in the UI. */
function friendlyErrorMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message : "";
  const name = error instanceof Error ? error.name : "";
  if (name === "AbortError" || raw.includes("taking longer")) {
    return "This is taking longer than expected. Please try again in a moment.";
  }
  if (raw.includes("access code")) {
    return "Please enter a valid access code to generate a try-on.";
  }
  if (raw.includes("JPEG") || raw.includes("PNG") || raw.includes("under 4 MB")) {
    return "Please upload a clear JPEG or PNG photo and try again.";
  }
  if (raw.includes("rejected the API key")) {
    return "That API key was rejected. Please check the key and try again.";
  }
  if (raw.includes("not configured")) {
    return "The try-on service isn't set up right now. Please try again later.";
  }
  if (raw.includes("rate-limiting") || raw.includes("busy")) {
    return "The try-on service is busy right now. Please wait a moment and try again.";
  }
  if (
    name === "TypeError" ||
    raw.includes("Failed to fetch") ||
    raw.includes("NetworkError") ||
    raw === ""
  ) {
    return "We couldn't reach the try-on service right now. Please check your connection and try again.";
  }
  return raw;
}

type StudioProps = {
  fixedMode: Mode;
  /** Preselect a catalog garment (e.g. from /try-on?garment=<id>). */
  initialGarmentId?: string;
  /** Page heading block, rendered at the top of the preview column so the
   *  controls rail can anchor flush under the header. */
  header?: ReactNode;
};

export default function Studio({ fixedMode, initialGarmentId, header }: StudioProps) {
  const mode = fixedMode;

  const [consentOpen, setConsentOpen] = useState(false);
  const [consentVersion, setConsentVersion] = useState(0);
  const subscribeConsent = useCallback((onStoreChange: () => void) => {
    window.addEventListener("storage", onStoreChange);
    window.addEventListener("faya:consent-changed", onStoreChange);
    return () => {
      window.removeEventListener("storage", onStoreChange);
      window.removeEventListener("faya:consent-changed", onStoreChange);
    };
  }, []);
  // Re-read after same-tab agree/reset via consentVersion; server snapshot is false.
  void consentVersion;
  const consentGiven = useSyncExternalStore(
    subscribeConsent,
    () => hasStoredConsent(),
    () => false,
  );

  const { unlocked } = useAccess();

  // Audio Stylist card is opt-in (Accessibility menu, default OFF) so the
  // studio opens clean; toggling it in the menu updates the studio live.
  const a11ySettings = useSyncExternalStore(
    subscribeA11ySettings,
    loadStoredSettings,
    () => DEFAULT_A11Y_SETTINGS,
  );
  const showAudioStylist = a11ySettings.audioStylist;

  const [personFile, setPersonFile] = useState<File | null>(null);
  const [personPreview, setPersonPreview] = useState<string | null>(null);

  // Demo-model choice starts EMPTY on every load (selectedModelId = null,
  // uploadedPhoto = null): the first thing in the preview is the dashed
  // upload dropzone, and picking a demo model is strictly optional. The
  // choice lives only for this session — it is not persisted or restored.
  const [demoIdChoice, setDemoIdChoice] = useState<string | null>(null);
  const demoId = demoIdChoice ?? "";
  const [sourceChoice, setSourceChoice] = useState<PersonSource | null>(null);
  const personSource: PersonSource = sourceChoice ?? "upload";

  function setDemoId(id: string) {
    setDemoIdChoice(id);
  }

  function setPersonSource(source: PersonSource) {
    setSourceChoice(source);
  }

  const initialGarment =
    GARMENTS.find((g) => g.id === initialGarmentId) ?? GARMENTS[0];
  // Outfit slots: one top + one bottom, or a single full-piece dress.
  const [topId, setTopId] = useState<string | null>(() =>
    initialGarment.slot === "top" ? initialGarment.id : null,
  );
  const [bottomId, setBottomId] = useState<string | null>(() =>
    initialGarment.slot === "bottom" ? initialGarment.id : null,
  );
  const [fullId, setFullId] = useState<string | null>(() =>
    initialGarment.slot === "full" ? initialGarment.id : null,
  );
  const [picker, setPicker] = useState<{ target: PickerTarget; returnId: string } | null>(
    null,
  );
  const [retailerFile, setRetailerFile] = useState<File | null>(null);
  const [retailerTitle, setRetailerTitle] = useState("");
  const [retailerPreview, setRetailerPreview] = useState<string | null>(null);

  const [announcement, setAnnouncement] = useState(() => {
    const preselected = GARMENTS.find((g) => g.id === initialGarmentId);
    return preselected
      ? `${preselected.name} is loaded in the studio. Upload your photo or pick a demo model, then press See it on me.`
      : mode === "retailer"
        ? "Pick a seated demo model on the left or upload your own, add a garment photo on the right, then press Preview this garment."
        : "Upload your photo or pick a seated demo model, choose a garment, and see the fit.";
  });
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  // Recent previews live in per-studio localStorage scopes (see
  // lib/recent-previews): consumer try-ons and retailer previews never mix.
  // Until the studio makes its own result/phase choice, the persisted
  // active preview is shown as the current result.
  const recentScope = mode === "consumer" ? "tryon" : "retailers";
  const { items: historyItems, activeId: activeHistoryId } =
    useRecentPreviews(recentScope);
  const [recentMenuId, setRecentMenuId] = useState<string | null>(null);
  const [menuPos, setMenuPos] = useState<{ left: number; top: number } | null>(null);
  const [renameTarget, setRenameTarget] = useState<
    (typeof historyItems)[number] | null
  >(null);
  const [renameDraft, setRenameDraft] = useState("");
  const persistedActivePreview =
    historyItems.find((item) => item.id === activeHistoryId) ?? null;
  // The persisted active preview may only surface while the current person
  // is still the one it was generated on — otherwise Before and After
  // could show two different models after a switch or navigation.
  const persistedMatchesPerson = persistedActivePreview?.modelId
    ? personSource === "demo" && demoId === persistedActivePreview.modelId
    : false;
  const [resultUrlChoice, setResultUrlChoice] = useState<string | null | undefined>(
    undefined,
  );
  const resultUrl =
    resultUrlChoice !== undefined
      ? resultUrlChoice
      : persistedMatchesPerson && persistedActivePreview
        ? persistedActivePreview.resultUrl
        : null;

  function setResultUrl(next: string | null) {
    setResultUrlChoice(next);
  }

  const [phaseChoice, setPhaseChoice] = useState<Phase | null>(null);
  const phase: Phase =
    phaseChoice ??
    (resultUrlChoice === undefined && persistedMatchesPerson ? "success" : "idle");

  function setPhase(next: Phase) {
    setPhaseChoice(next);
  }

  // Preview view: segmented control (Before / Compare / After) so the
  // finished look is reachable without dragging the comparison slider.
  const [viewMode, setViewMode] = useState<"before" | "compare" | "after">("compare");
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const expandBtnRef = useRef<HTMLButtonElement>(null);
  const [resultBlurred, setResultBlurred] = useState(false);

  const closeLightbox = useCallback(() => {
    setLightboxOpen(false);
    expandBtnRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!lightboxOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeLightbox();
    };
    document.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [lightboxOpen, closeLightbox]);

  /** Older entries without saved colorimetry: re-run the skin-tone
   *  analysis on the entry's own Before image, restore that person's tone
   *  in the assistant, and backfill the entry so later restores are exact. */
  async function reanalyzeEntryColorimetry(item: (typeof historyItems)[number]) {
    try {
      const response = await fetch(item.beforeImageUrl);
      const blob = await response.blob();
      const file = new File([blob], "recent-preview.jpg", {
        type: blob.type || "image/jpeg",
      });
      const analysis = await analyzePhotoTone(file);
      const restored: SavedColorimetry = {
        profileId: analysis.profile.id,
        toneHex: analysis.toneHex,
        toneLabel: analysis.toneLabel,
        presentation: "ambiguous",
        profile: analysis.profile,
      };
      notifyColourMatch({
        profileId: restored.profileId,
        source: "upload",
        toneHex: restored.toneHex ?? undefined,
        toneLabel: restored.toneLabel ?? undefined,
        presentation: restored.presentation,
        profile: restored.profile,
      });
      updateRecentPreviews(recentScope, (prev) => ({
        items: prev.items.map((entry) =>
          entry.id === item.id && !entry.colorimetry
            ? { ...entry, colorimetry: restored }
            : entry,
        ),
        activeId: prev.activeId,
      }));
    } catch {
      // Before image no longer reachable — keep the current card as-is.
    }
  }

  /** Restore an earlier generated preview from Recent previews (no new generation).
   *  Restores the entry's exact after image and syncs the demo-model
   *  selection to the model it was generated on, so Before and After always
   *  show the same person. Also restores the entry's OWN saved colorimetry
   *  (uploaded-photo looks bring their real tone back, never a demo tone
   *  left stuck from before), re-analyzing the Before image when the entry
   *  predates saved colorimetry. */
  function restoreHistoryItem(item: (typeof historyItems)[number]) {
    const restoreModelId =
      item.modelId ??
      DEMO_MODELS.find((model) => model.imageSrc === item.beforeImageUrl)?.id ??
      DEMO_MODELS.find((model) => model.caption === item.modelLabel)?.id ??
      null;
    if (restoreModelId) {
      setDemoId(restoreModelId);
      setPersonSource("demo");
    } else if (/^(blob:|data:image\/)/.test(item.beforeImageUrl)) {
      // Uploaded-photo entry: bring its photo back as the Before image.
      // Newer entries store a persistent data: URL; older blob: entries are
      // best-effort within the session (the slider falls back gracefully).
      setPersonPreview(item.beforeImageUrl);
      setPersonFile(null);
      setPersonSource("upload");
    }
    if (item.colorimetry) {
      notifyColourMatch({
        profileId: item.colorimetry.profileId,
        source: restoreModelId ? "demo" : "upload",
        toneHex: item.colorimetry.toneHex ?? undefined,
        toneLabel: item.colorimetry.toneLabel ?? undefined,
        presentation: item.colorimetry.presentation,
        profile: item.colorimetry.profile,
      });
    } else if (restoreModelId) {
      const tone = skinToneForDemoModel(restoreModelId);
      notifyColourMatch({
        profileId: profileForDemoModel(restoreModelId).id,
        source: "demo",
        toneHex: tone.hex,
        toneLabel: tone.label,
        presentation: presentationForDemoModel(restoreModelId),
      });
    } else if (item.beforeImageUrl) {
      void reanalyzeEntryColorimetry(item);
    }
    // Restore the exact outfit worn in the photo: set the slots directly
    // (not via applyOutfitPick, whose resetAttempt would clear the preview
    // being restored). Legacy entries fall back to matching garment names.
    const restoreGarmentIds =
      item.garmentIds && item.garmentIds.length > 0
        ? item.garmentIds
        : item.garmentName
            .split(" with ")
            .map((part) => GARMENTS.find((g) => g.name === part.trim())?.id)
            .filter((id): id is string => Boolean(id));
    const restoreGarments = restoreGarmentIds
      .map((id) => GARMENTS.find((g) => g.id === id))
      .filter((g) => g !== undefined);
    if (restoreGarments.length > 0) {
      const full = restoreGarments.find((g) => g.slot === "full");
      if (full) {
        setFullId(full.id);
        setTopId(null);
        setBottomId(null);
      } else {
        const top = restoreGarments.find((g) => g.slot === "top");
        const bottom = restoreGarments.find((g) => g.slot === "bottom");
        if (top) setTopId(top.id);
        if (bottom) setBottomId(bottom.id);
        setFullId(null);
      }
    }
    setResultUrl(item.afterImageUrl || item.resultUrl);
    updateRecentPreviews(recentScope, (prev) => ({ items: prev.items, activeId: item.id }));
    setPhase("success");
    setViewMode(loadStoredSettings().motor ? "after" : "compare");
    setAnnouncement(
      `Showing your earlier preview: ${item.garmentLabel} on ${item.modelLabel}. Use the comparison slider or press Listen for the full description.`,
    );
  }
  /** Close the recent-card ⋮ menu on outside click or Escape. */
  useEffect(() => {
    if (!recentMenuId) return;
    function onPointerDown(event: MouseEvent) {
      const target = event.target as HTMLElement;
      if (!target.closest(`[data-recent-menu="${recentMenuId}"]`)) {
        setRecentMenuId(null);
      }
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setRecentMenuId(null);
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [recentMenuId]);

  /** Save the rename modal's draft to this studio's history scope. */
  function saveRename() {
    if (!renameTarget) return;
    const name = renameDraft.trim();
    if (name && name !== renameTarget.garmentLabel) {
      updateRecentPreviews(recentScope, (prev) => ({
        items: prev.items.map((entry) =>
          entry.id === renameTarget.id
            ? { ...entry, garmentName: name, garmentLabel: name }
            : entry,
        ),
        activeId: prev.activeId,
      }));
    }
    setRenameTarget(null);
  }

  // Rename modal / recent-card ⋮ menu: lock background scroll while
  // either is open (compensating for the hidden scrollbar so the page
  // doesn't jump) and close on Escape.
  useEffect(() => {
    if (!renameTarget && !recentMenuId) return;
    const body = document.body;
    const prevOverflow = body.style.overflow;
    const prevPaddingRight = body.style.paddingRight;
    const scrollbarWidth =
      window.innerWidth - document.documentElement.clientWidth;
    body.style.overflow = "hidden";
    if (scrollbarWidth > 0) {
      body.style.paddingRight = `${scrollbarWidth}px`;
    }
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      if (renameTarget) setRenameTarget(null);
      else setRecentMenuId(null);
    }
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      body.style.overflow = prevOverflow;
      body.style.paddingRight = prevPaddingRight;
    };
  }, [renameTarget, recentMenuId]);

  /** Delete a saved look; deleting the active one resets the viewer clean. */
  function deleteRecentItem(item: (typeof historyItems)[number]) {
    const wasActive = item.id === activeHistoryId;
    updateRecentPreviews(recentScope, (prev) => ({
      items: prev.items.filter((entry) => entry.id !== item.id),
      activeId: prev.activeId === item.id ? null : prev.activeId,
    }));
    setRecentMenuId(null);
    if (wasActive) {
      resetAttempt();
      setAnnouncement(standardAnnouncement());
    }
  }

  const [canvasDrag, setCanvasDrag] = useState(false);
  const [toastDismissed, setToastDismissed] = useState<string | null>(null);
  // Bumped on each finished generation so the Compare slider plays its
  // one-shot reveal sweep for the fresh result.
  const [revealSweepId, setRevealSweepId] = useState(0);
  const [toastClosing, setToastClosing] = useState(false);
  const toastTimerRef = useRef<number | undefined>(undefined);

  // Collapsible controls sidebar (Steps 1 & 2). Open by default; on small
  // screens it starts collapsed (preview leads) until the user opens it.
  // The user's explicit choice wins over the viewport default.
  const [sidebarChoice, setSidebarChoice] = useState<boolean | null>(null);
  const smallScreen = useSyncExternalStore(
    subscribeSmallScreen,
    getSmallScreenSnapshot,
    () => false,
  );
  const sidebarOpen = sidebarChoice ?? !smallScreen;
  const openControlsRef = useRef<HTMLButtonElement>(null);
  const openControlsRailRef = useRef<HTMLButtonElement>(null);
  const hideControlsRef = useRef<HTMLButtonElement>(null);

  const requestIdRef = useRef<string | null>(null);
  const attemptRef = useRef(0);
  const personInputRef = useRef<HTMLInputElement>(null);
  const retailerModelInputRef = useRef<HTMLInputElement>(null);

  const outfit = useMemo<Garment[]>(() => {
    const byId = (id: string | null) => GARMENTS.find((g) => g.id === id);
    const full = byId(fullId);
    if (full) return [full];
    const pieces: Garment[] = [];
    const top = byId(topId);
    if (top) pieces.push(top);
    const bottom = byId(bottomId);
    if (bottom) pieces.push(bottom);
    return pieces;
  }, [topId, bottomId, fullId]);
  const outfitLabel = outfit.map((g) => g.name).join(" with ");
  const fullGarment = outfit.find((g) => g.slot === "full");
  const topGarment = outfit.find((g) => g.slot === "top");
  const bottomGarment = outfit.find((g) => g.slot === "bottom");
  const outfitTotal = outfit.reduce((sum, g) => sum + g.price, 0);
  const outfitTags = [...new Set(outfit.flatMap((g) => g.tags))];
  const { currency, lang } = useLocale();
  const savedIds = useSavedIds();
  const outfitSaved =
    outfit.length > 0 && outfit.every((g) => savedIds.includes(g.id));

  function slotCard(slot: GarmentSlot, garment: Garment) {
    return (
      <div>
        <p className="mb-1 text-xs font-bold uppercase tracking-wider text-muted">
          {SLOT_LABELS[slot]}
        </p>
        <div className="flex items-center gap-3 rounded-xl border border-soft bg-paper p-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={garment.imageSrc}
            alt=""
            data-garment-thumb={garment.id}
            className="h-16 w-12 shrink-0 rounded bg-stone object-cover"
          />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold leading-tight">{garment.name}</p>
            <p className="text-xs text-muted">{garment.colourName}</p>
            <p className="text-xs font-bold">
              {formatPrice(garment.price, currency, lang)}
            </p>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1">
            <button
              id={`outfit-change-${slot}`}
              type="button"
              onClick={() => openPicker(slot, `outfit-change-${slot}`)}
              aria-haspopup="dialog"
              className="text-xs font-bold text-accent-deep underline-offset-4 transition-colors duration-150 hover:underline"
            >
              Change
            </button>
            <button
              type="button"
              onClick={() => removeFromSlot(slot)}
              aria-label={`Remove ${garment.name}`}
              className="flex h-7 w-7 items-center justify-center rounded-md text-ink transition-colors duration-150 hover:bg-stone"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="h-4 w-4"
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
        </div>
      </div>
    );
  }

  function addSlotPrompt(slot: GarmentSlot) {
    return (
      <div>
        <p className="mb-1 text-xs font-bold uppercase tracking-wider text-muted">
          {SLOT_LABELS[slot]}
        </p>
        <button
          id={`outfit-add-${slot}`}
          type="button"
          onClick={() => openPicker(slot, `outfit-add-${slot}`)}
          aria-haspopup="dialog"
          className="w-full rounded-xl border border-dashed border-inputline bg-stone/50 px-3 py-3 text-sm font-bold text-muted transition-colors duration-150 hover:border-accent hover:text-accent-deep"
        >
          + Add {slot === "full" ? "a dress" : `a ${slot}`}
        </button>
      </div>
    );
  }
  const selectedModel = useMemo(
    () => DEMO_MODELS.find((m) => m.id === demoId) ?? DEMO_MODELS[0],
    [demoId],
  );
  // Catalog browsing lives on /collection; this studio receives its garment via props.

  const beforeSrc =
    personSource === "upload" && personPreview ? personPreview : selectedModel.imageSrc;
  const beforeAlt =
    personSource === "upload" && personPreview
      ? "Your original photo, before the AI try-on"
      : `Before: ${selectedModel.description}`;

  // Viewer lock: while a history item is the showing preview, BOTH sides of
  // Compare come from that entry's saved pair — never from the sidebar's
  // current selection — so Before and After can never show two people.
  // Manual demo/photo changes clear the active item (see handlers), which
  // drops the viewer back to the current person's single Before image.
  const activeHistoryItem = persistedActivePreview;
  const activeAfterUrl = activeHistoryItem
    ? activeHistoryItem.afterImageUrl || activeHistoryItem.resultUrl
    : null;
  const showingHistoryPreview =
    resultUrl !== null && activeAfterUrl !== null && resultUrl === activeAfterUrl;
  const viewerBeforeSrc =
    showingHistoryPreview && activeHistoryItem?.beforeImageUrl
      ? activeHistoryItem.beforeImageUrl
      : beforeSrc;
  const viewerAfterSrc = showingHistoryPreview ? activeAfterUrl : resultUrl;

  const hasPerson =
    personSource === "demo" || (personSource === "upload" && personPreview !== null);

  const speechScript = useMemo(() => {
    if (mode === "retailer") {
      const name = retailerTitle.trim() || "your garment";
      return `Retailer preview: ${name}, shown on a seated demo model. Upload a clear flat-lay or hanger photo for the most accurate preview, and name the colour and garment type so the fit lands well.`;
    }
    return outfitSpeechScript(outfit);
  }, [mode, retailerTitle, outfit]);

  // Consent is read via useSyncExternalStore above (no mount effect needed).

  // Access unlock state comes from AccessProvider (probes /api/access on mount).

  // Object-URL previews are created in the change handlers below and
  // revoked when replaced or on unmount — EXCEPT any URL still referenced
  // by a saved Recent previews entry, which must stay alive for restore.
  const personPreviewRef = useRef<string | null>(null);
  const retailerPreviewRef = useRef<string | null>(null);

  function revokePersonPreviewIfUnreferenced(url: string | null) {
    if (!url) return;
    const referenced = getRecentPreviewsSnapshot(recentScope).items.some(
      (item) => item.beforeImageUrl === url,
    );
    if (!referenced) URL.revokeObjectURL(url);
  }

  useEffect(() => {
    return () => {
      const url = personPreviewRef.current;
      if (
        url &&
        !getRecentPreviewsSnapshot(recentScope).items.some(
          (item) => item.beforeImageUrl === url,
        )
      ) {
        URL.revokeObjectURL(url);
      }
      if (retailerPreviewRef.current) URL.revokeObjectURL(retailerPreviewRef.current);
    };
  }, [recentScope]);

  // Error toast auto-dismisses after 8s (the close button dismisses sooner).
  useEffect(() => {
    if (!errorMessage || phase !== "error") return;
    const timer = setTimeout(() => setToastDismissed(errorMessage), 8000);
    return () => clearTimeout(timer);
  }, [errorMessage, phase]);

  /** Focus whichever reopen control is currently visible: the collapsed
   *  rail's » button on desktop, the main-column button on small screens. */
  function focusOpenControls() {
    const rail = openControlsRailRef.current;
    const target =
      rail && rail.offsetParent !== null ? rail : openControlsRef.current;
    target?.focus();
  }

  function closeSidebar() {
    setSidebarChoice(false);
    // The reopen button mounts with the closed state — move focus to it.
    setTimeout(focusOpenControls, 0);
  }

  function openSidebar() {
    setSidebarChoice(true);
    setTimeout(() => hideControlsRef.current?.focus(), 0);
  }

  /** Collapsed rail icon: expand the sidebar and land on that step's control. */
  function jumpToStep(step: 1 | 2) {
    setSidebarChoice(true);
    setTimeout(() => {
      const root = document.getElementById("studio-controls");
      if (!root) return;
      const target =
        step === 1
          ? root.querySelector<HTMLElement>('input[name^="demo-model"]')
          : mode === "retailer"
            ? document.querySelector<HTMLElement>("#retailer-garment-photo")
            : (root.querySelector<HTMLElement>('button[aria-haspopup="dialog"]') ??
              root.querySelector<HTMLElement>("#recent-previews-heading") ??
              root.querySelector<HTMLElement>('input[type="text"]'));
      target?.focus();
    }, 60);
  }

  // Mobile slide-over drawer: Escape closes it.
  useEffect(() => {
    if (!sidebarOpen || !smallScreen) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setSidebarChoice(false);
      setTimeout(focusOpenControls, 0);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [sidebarOpen, smallScreen]);

  function handlePersonFile(file: File | null) {
    revokePersonPreviewIfUnreferenced(personPreviewRef.current);
    const url = file ? URL.createObjectURL(file) : null;
    personPreviewRef.current = url;
    setPersonPreview(url);
    setPersonFile(file);
    if (file) {
      setPersonSource("upload");
      clearActivePreview();
      // Derive the colourimetry match from the photo itself (on-device
      // sampling with a seeded fallback) and hand it to the assistant.
      void analyzePhotoTone(file).then((analysis) =>
        notifyColourMatch({
          profileId: analysis.profile.id,
          source: "upload",
          toneHex: analysis.toneHex,
          toneLabel: analysis.toneLabel,
          presentation: "ambiguous",
        }),
      );
    }
    resetAttempt();
    if (file) {
      // Single-image Before state for the new photo; no stale preview text.
      setViewMode("before");
      setAnnouncement(standardAnnouncement());
    }
  }

  function handleCanvasDragOver(e: DragEvent) {
    e.preventDefault();
    setCanvasDrag(true);
  }

  function handleCanvasDragLeave() {
    setCanvasDrag(false);
  }

  function handleCanvasDrop(e: DragEvent) {
    e.preventDefault();
    setCanvasDrag(false);
    const dropped = e.dataTransfer.files?.[0] ?? null;
    if (dropped) handlePersonFile(dropped);
  }

  function handleRetailerFile(file: File | null) {
    if (retailerPreviewRef.current) URL.revokeObjectURL(retailerPreviewRef.current);
    const url = file ? URL.createObjectURL(file) : null;
    retailerPreviewRef.current = url;
    setRetailerPreview(url);
    setRetailerFile(file);
    if (file) {
      // A retailer garment upload also wakes the assistant's colour match
      // for the demo model the preview will be shown on.
      const tone = skinToneForDemoModel(demoId || DEMO_MODELS[0].id);
      notifyColourMatch({
        profileId: profileForDemoModel(demoId || DEMO_MODELS[0].id).id,
        source: "upload",
        toneHex: tone.hex,
        toneLabel: tone.label,
        presentation: presentationForDemoModel(demoId || DEMO_MODELS[0].id),
      });
    }
    resetAttempt();
  }

  /** Forget which recent preview is active, so the persisted "After" can
   *  never reappear paired with a different Before after navigation. Called
   *  only from manual model/photo changes (event handlers). */
  function clearActivePreview() {
    updateRecentPreviews(recentScope, (prev) => ({ items: prev.items, activeId: null }));
  }

  /** Standard instruction text, restored whenever a manual person change
   *  clears a preview (so no stale "earlier preview" banner lingers). */
  function standardAnnouncement(): string {
    return mode === "retailer"
      ? "Pick a seated demo model on the left or upload your own, add a garment photo on the right, then press Preview this garment."
      : "Upload your photo or pick a seated demo model, choose a garment, and see the fit.";
  }

  /** Any selection change invalidates the old result and its idempotency key. */
  function resetAttempt() {
    requestIdRef.current = null;
    setResultUrl(null);
    setResultBlurred(false);
    setViewMode("compare");
    setErrorMessage(null);
    if (phase !== "working") setPhase("idle");
  }

  /** Apply a pick in one slot, enforcing outfit rules (a dress clears
   *  top+bottom; a top or bottom clears any dress). */
  function applyOutfitPick(slot: GarmentSlot, id: string) {
    if (slot === "full") {
      setFullId(id);
      setTopId(null);
      setBottomId(null);
    } else if (slot === "top") {
      setTopId(id);
      setFullId(null);
    } else {
      setBottomId(id);
      setFullId(null);
    }
    resetAttempt();
    const garment = GARMENTS.find((g) => g.id === id);
    if (garment) {
      setAnnouncement(`${garment.name} selected. Press See it on me when you're ready.`);
    }
  }

  // A new garment arriving via the URL (e.g. the assistant's "Try it on →"
  // deep-link) loads into its slot WITHOUT remounting the studio — demo
  // model, uploaded photo, and Recent previews all stay put. The initial
  // prop value is already applied by the slot state initialisers above, so
  // this only reacts to later prop changes, adjusting state during render
  // (the React-endorsed pattern for derived-from-props updates).
  const [appliedGarmentId, setAppliedGarmentId] = useState(initialGarmentId);
  if (appliedGarmentId !== initialGarmentId) {
    setAppliedGarmentId(initialGarmentId);
    const garment = GARMENTS.find((g) => g.id === initialGarmentId);
    if (garment) {
      // Inline the slot + reset updates (applyOutfitPick also touches a ref
      // via resetAttempt, which must not run during render).
      if (garment.slot === "full") {
        setFullId(garment.id);
        setTopId(null);
        setBottomId(null);
      } else if (garment.slot === "top") {
        setTopId(garment.id);
        setFullId(null);
      } else {
        setBottomId(garment.id);
        setFullId(null);
      }
      setResultUrl(null);
      setResultBlurred(false);
      setViewMode("compare");
      setErrorMessage(null);
      if (phase !== "working") setPhase("idle");
      setAnnouncement(`${garment.name} selected. Press See it on me when you're ready.`);
    }
  }

  function removeFromSlot(slot: GarmentSlot) {
    if (slot === "top") setTopId(null);
    else if (slot === "bottom") setBottomId(null);
    else setFullId(null);
    resetAttempt();
  }

  function openPicker(target: PickerTarget, returnId: string) {
    setPicker({ target, returnId });
  }

  function closePicker() {
    const returnId = picker?.returnId;
    setPicker(null);
    if (returnId) {
      setTimeout(() => {
        // The trigger may have been replaced by its slot card (e.g. an
        // "+ Add" prompt becomes the picked piece) — fall back to a slot
        // Change button so focus never drops to the page body.
        const el =
          document.getElementById(returnId) ??
          document.querySelector<HTMLElement>('[id^="outfit-change-"]');
        el?.focus();
      }, 0);
    }
  }

  function toggleOutfitSaved() {
    if (outfit.length === 0) return;
    if (outfitSaved) {
      outfit.forEach((g) => toggleSavedId(g.id));
    } else {
      outfit.forEach((g) => {
        if (!savedIds.includes(g.id)) toggleSavedId(g.id);
      });
    }
  }

  function handleAgree() {
    storeConsent();
    setConsentVersion((v) => v + 1);
    setConsentOpen(false);
    setAnnouncement("Thank you — consent saved on this device. You can try something on now.");
  }

  function handleConsentAgree() {
    handleAgree();
    void startTryOn({ consentOverride: true });
  }

  /** Download the generated look through /api/download, which fetches the
   *  remote Clothsy image server-side (browser CORS would block a direct
   *  blob download). A probe fetch first so failures land on the toast. */
  async function downloadResult() {
    if (!resultUrl) return;
    const slug =
      mode === "retailer" ? "retailer-preview" : outfit.map((g) => g.id).join("-");
    const filename = `fitasyouare-${slug}.jpg`;
    const proxyUrl = `/api/download?url=${encodeURIComponent(resultUrl)}&filename=${encodeURIComponent(filename)}`;
    try {
      const probe = await fetch(proxyUrl, { signal: AbortSignal.timeout(30_000) });
      if (!probe.ok) throw new Error(`Download failed: ${probe.status}`);
      await probe.body?.cancel().catch(() => {});
      const anchor = document.createElement("a");
      anchor.href = proxyUrl;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
    } catch {
      setPhase("error");
      setErrorMessage("We couldn't download that image. Please try again in a moment.");
      setToastDismissed(null);
      setToastClosing(false);
      setAnnouncement("");
    }
  }

  function prerequisiteProblem(consentOk: boolean = consentGiven): string | null {
    if (!consentOk) return "We'll ask for adult consent before your first live try-on — just once.";
    if (!unlocked) return "Enter the access code from the header to use live try-on. Browsing works without it.";
    if (mode === "consumer" && outfit.length === 0) {
      return "Choose a garment in step 2 — a top, a bottom, or a dress.";
    }
    if (mode === "consumer" && personSource === "upload" && !personFile) {
      return "Choose your photo, or switch back to a demo model.";
    }
    if (mode === "retailer" && personSource === "upload" && !personFile) {
      return "Upload your own model photo, or pick a demo model on the left.";
    }
    if (mode === "retailer" && !retailerFile) return "Upload one garment photo to preview.";
    if (mode === "retailer" && !retailerTitle.trim()) {
      return "Give your garment a short name, like “Rust linen shirt”.";
    }
    return null;
  }

  const previewCanvasRef = useRef<HTMLDivElement>(null);

  /**
   * Signature "garment fly-to-model": cut-out copies of the outfit
   * thumbnails lift off Your outfit, arc slowly across to the preview
   * canvas (top → upper torso first, bottom → legs staggered 160ms
   * behind), scaling up mid-flight for readability before dissolving
   * into the generating shimmer (~1400ms). The ghost is a bare <img>
   * appended straight to <body> (same stacking context as the preview —
   * no wrapper, will-change, or isolation in between) with
   * mix-blend-mode:multiply plus a contrast/brightness lift that pushes
   * the garment photo's off-white background to pure white, so only the
   * silhouette floats. Skipped under reduced motion
   * (system preference or the Accessibility pause-motion setting);
   * ghost elements are always removed on finish (plus a timeout backstop).
   */
  function flyGarmentThumbs() {
    if (typeof window === "undefined") return;
    const reduced =
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      document.documentElement.classList.contains("a11y-seizure-safe");
    if (reduced) return;
    const target = previewCanvasRef.current?.getBoundingClientRect();
    if (!target) return;
    type FlySource = {
      el: Element;
      src: string;
      /** Landing spot as a fraction of the preview height. */
      zoneY: number;
      delay: number;
      tilt: number;
    };
    const sources: FlySource[] = [];
    if (mode === "consumer") {
      const pieces: Array<{ garment: Garment; zoneY: number; delay: number; tilt: number }> = [];
      if (topGarment) pieces.push({ garment: topGarment, zoneY: 0.36, delay: 0, tilt: -2 });
      if (fullGarment) pieces.push({ garment: fullGarment, zoneY: 0.5, delay: 0, tilt: 0 });
      if (bottomGarment) pieces.push({ garment: bottomGarment, zoneY: 0.68, delay: 160, tilt: 2 });
      for (const piece of pieces) {
        const el = document.querySelector(`[data-garment-thumb="${piece.garment.id}"]`);
        if (el) {
          sources.push({ el, src: piece.garment.imageSrc, zoneY: piece.zoneY, delay: piece.delay, tilt: piece.tilt });
        }
      }
    } else {
      const el = document.querySelector("[data-retailer-thumb]");
      const src = el instanceof HTMLImageElement ? el.currentSrc || el.src : "";
      if (el && src) sources.push({ el, src, zoneY: 0.5, delay: 0, tilt: 0 });
    }
    if (sources.length === 0) return;
    const targetCenterX = target.left + target.width / 2;
    sources.forEach((source) => {
      const rect = source.el.getBoundingClientRect();
      if (rect.width === 0) return;
      const targetCenterY = target.top + target.height * source.zoneY;
      const ghost = document.createElement("img");
      ghost.src = source.src;
      ghost.alt = "";
      ghost.setAttribute("aria-hidden", "true");
      ghost.style.cssText = [
        "position:fixed",
        `left:${rect.left}px`,
        `top:${rect.top}px`,
        `width:${rect.width}px`,
        `height:${rect.height}px`,
        "object-fit:cover",
        "background:transparent",
        "border:0",
        "padding:0",
        "margin:0",
        "box-shadow:none",
        "filter:contrast(1.08) brightness(1.04)",
        "mix-blend-mode:multiply",
        "pointer-events:none",
        "z-index:80",
      ].join(";");
      document.body.appendChild(ghost);
      const dx = targetCenterX - (rect.left + rect.width / 2);
      const dy = targetCenterY - (rect.top + rect.height / 2);
      const cleanup = () => ghost.remove();
      try {
        const animation = ghost.animate(
          [
            { transform: "translate(0px, 0px) scale(1) rotate(0deg)", opacity: 1 },
            {
              transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 72}px) scale(1.45) rotate(${source.tilt}deg)`,
              opacity: 1,
              offset: 0.45,
            },
            {
              transform: `translate(${dx * 0.86}px, ${dy * 0.86}px) scale(1.1) rotate(0deg)`,
              opacity: 1,
              offset: 0.79,
            },
            {
              transform: `translate(${dx}px, ${dy}px) scale(1.02) rotate(0deg)`,
              opacity: 0,
            },
          ],
          {
            duration: 1400,
            delay: source.delay,
            easing: "cubic-bezier(0.16, 1, 0.3, 1)",
            fill: "backwards",
          },
        );
        animation.onfinish = cleanup;
      } catch {
        cleanup();
        return;
      }
      window.setTimeout(cleanup, 1400 + source.delay + 150);
    });
  }

  /** Primary CTA: fly the outfit first when generation will actually run. */
  function handlePrimaryAction() {
    if (!prerequisiteProblem()) flyGarmentThumbs();
    void startTryOn();
  }

  async function startTryOn(opts?: { consentOverride?: boolean }) {
    // Consent is asked here — on the first live action — never as a banner.
    if (!consentGiven && !opts?.consentOverride) {
      setConsentOpen(true);
      setAnnouncement(
        "Please confirm adult consent to continue — it takes a moment and is stored on this device.",
      );
      return;
    }
    const problem = prerequisiteProblem(opts?.consentOverride ?? consentGiven);
    if (problem) {
      setPhase("error");
      setErrorMessage(problem);
      setToastDismissed(null);
      setToastClosing(false);
      // The alert below speaks the detail; keep the live region from repeating it.
      setAnnouncement("");
      return;
    }

    const attempt = ++attemptRef.current;
    requestIdRef.current ??= newRequestId();
    setPhase("working");
    setErrorMessage(null);
    setResultUrl(null);
    setAnnouncement("Generating your try-on preview…");

    const isStale = () => attemptRef.current !== attempt;

    try {
      const form = new FormData();
      form.set("mode", mode);
      form.set("consent", "true");
      form.set("requestId", requestIdRef.current);
      form.set("personSource", personSource);
      form.set("personId", demoId);
      if (mode === "consumer") {
        form.set("garmentIds", JSON.stringify(outfit.map((g) => g.id)));
      } else {
        form.set("garmentTitle", retailerTitle.trim());
        if (retailerFile) form.set("garmentFile", await shrinkImage(retailerFile));
      }
      if (personSource === "upload" && personFile) {
        form.set("photo", await shrinkImage(personFile));
      }

      // Bound the create call so a hung connection can't spin forever; a
      // retry reuses the same Idempotency-Key, so it never double-charges.
      const createController = new AbortController();
      const createTimer = setTimeout(
        () => createController.abort(),
        mode === "consumer" && outfit.length === 2 ? 180_000 : 60_000,
      );
      let res: Response;
      try {
        res = await fetch("/api/tryon", {
          method: "POST",
          headers: clothsyKeyHeaders(),
          body: form,
          signal: createController.signal,
        });
      } finally {
        clearTimeout(createTimer);
      }
      const created = (await res.json().catch(() => ({}))) as {
        id?: string;
        error?: string;
      };
      if (isStale()) return;
      if (!res.ok || !created.id) {
        throw new Error(created.error ?? "We couldn't start that preview. Please try again.");
      }

      setAnnouncement("Generating your try-on preview…");

      const deadline = deadlineFromNow(150_000);
      while (nowMs() < deadline) {
        await sleep(3000);
        if (isStale()) return;
        const pollController = new AbortController();
        const pollTimer = setTimeout(() => pollController.abort(), 20_000);
        let pollRes: Response;
        try {
          pollRes = await fetch(`/api/tryon?id=${encodeURIComponent(created.id)}`, {
            headers: clothsyKeyHeaders(),
            signal: pollController.signal,
          });
        } finally {
          clearTimeout(pollTimer);
        }
        const poll = (await pollRes.json().catch(() => ({}))) as {
          status?: string;
          resultUrl?: string | null;
          message?: string | null;
          error?: string;
        };
        if (isStale()) return;
        if (!pollRes.ok) {
          throw new Error(poll.error ?? "We lost track of your preview. Please try again.");
        }
        if (poll.status === "success" && poll.resultUrl) {
          setResultUrl(poll.resultUrl);
          setResultBlurred(true);
          setTimeout(() => setResultBlurred(false), 120);
          setPhase("success");
          setRevealSweepId((n) => n + 1);
          // Motor-impairment profile: land straight on the finished look.
          setViewMode(loadStoredSettings().motor ? "after" : "compare");
          const what =
            mode === "retailer"
              ? retailerTitle.trim() || "your garment"
              : outfitLabel;
          const historyId = newRequestId();
          const modelLabel =
            personSource === "demo" ? selectedModel.caption : "Your photo";
          const newResultUrl = poll.resultUrl;
          // Capture the exact before/after pair and model with the entry, so
          // restoring it can never mix two different people in the slider.
          const captureModelId =
            personSource === "demo" ? demoId || DEMO_MODELS[0].id : null;
          let captureBeforeImageUrl =
            personSource === "demo"
              ? selectedModel.imageSrc
              : (personPreview ?? selectedModel.imageSrc);
          // Save this person's analyzed colorimetry with the entry, so
          // restoring it later brings THEIR tone back — never a demo model's.
          let captureColorimetry: SavedColorimetry | undefined;
          if (personSource === "demo") {
            const captureDemoId = demoId || DEMO_MODELS[0].id;
            const tone = skinToneForDemoModel(captureDemoId);
            const profile = profileForDemoModel(captureDemoId);
            captureColorimetry = {
              profileId: profile.id,
              toneHex: tone.hex,
              toneLabel: tone.label,
              presentation: presentationForDemoModel(captureDemoId),
              profile,
            };
          } else if (personFile) {
            const analysis = await analyzePhotoTone(personFile);
            if (isStale()) return;
            captureColorimetry = {
              profileId: analysis.profile.id,
              toneHex: analysis.toneHex,
              toneLabel: analysis.toneLabel,
              presentation: "ambiguous",
              profile: analysis.profile,
            };
            // Persist the Before as a resized JPEG data URL — a blob: URL
            // would die on revoke/reload and break the Compare slider.
            try {
              captureBeforeImageUrl = await fileToDataUrl(personFile);
            } catch {
              // Keep the session blob preview as the fallback.
            }
            if (isStale()) return;
          }
          updateRecentPreviews(recentScope, (prev) => ({
            items: [
              {
                id: historyId,
                resultUrl: newResultUrl,
                garmentLabel: what,
                modelLabel,
                beforeImageUrl: captureBeforeImageUrl,
                afterImageUrl: newResultUrl,
                modelId: captureModelId,
                garmentName: what,
                garmentIds:
                  mode === "consumer" ? outfit.map((g) => g.id) : undefined,
                colorimetry: captureColorimetry,
              },
              ...prev.items.filter((item) => item.resultUrl !== newResultUrl),
            ].slice(0, 8),
            activeId: historyId,
          }));
          setAnnouncement("Your preview is ready.");
          // A finished preview refreshes the assistant's colour match.
          if (personSource === "demo") {
            const tone = skinToneForDemoModel(demoId || DEMO_MODELS[0].id);
            notifyColourMatch({
              profileId: profileForDemoModel(demoId || DEMO_MODELS[0].id).id,
              source: "try-on",
              toneHex: tone.hex,
              toneLabel: tone.label,
              presentation: presentationForDemoModel(demoId || DEMO_MODELS[0].id),
            });
          } else if (personFile) {
            void analyzePhotoTone(personFile).then((analysis) =>
              notifyColourMatch({
                profileId: analysis.profile.id,
                source: "try-on",
                toneHex: analysis.toneHex,
                toneLabel: analysis.toneLabel,
                presentation: "ambiguous",
              }),
            );
          }
          return;
        }
        if (poll.status === "failed") {
          throw new Error(
            poll.message ??
              "We couldn't generate that preview from these photos. Try a clearer front-facing photo — failed previews aren't charged.",
          );
        }
      }
      throw new Error(
        "Your preview is taking longer than usual. It may still finish — press the button again and you won't be charged twice.",
      );
    } catch (error) {
      if (isStale()) return;
      const message = friendlyErrorMessage(error);
      setPhase("error");
      setErrorMessage(message);
      setToastDismissed(null);
      setToastClosing(false);
      setAnnouncement("");
    }
  }

  const canvasMaxWidth =
    sidebarOpen ? "max-w-[40rem]" : "max-w-3xl";
  const working = phase === "working";
  const showToast =
    phase === "error" && errorMessage !== null && toastDismissed !== errorMessage;
  const tryHint = working
    ? "Generating your preview…"
    : (prerequisiteProblem() ??
      "Ready when you are — about 20–30 seconds. Failed previews aren't charged.");

  const closeToast = useCallback(() => {
    if (!errorMessage) return;
    setToastClosing(true);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(
      () => setToastDismissed(errorMessage),
      reduced ? 0 : 300,
    );
  }, [errorMessage]);

  // Auto-dismiss error toasts after ~4.5s (fade starts at 4.2s); timers are
  // cleaned up whenever the toast changes or the studio unmounts.
  useEffect(() => {
    if (!showToast || !errorMessage) return;
    const t = window.setTimeout(closeToast, 4200);
    return () => window.clearTimeout(t);
  }, [showToast, errorMessage, closeToast]);

  useEffect(() => () => window.clearTimeout(toastTimerRef.current), []);

  const afterAlt =
    mode === "retailer"
      ? `Generated with AI: a demo model wearing ${retailerTitle.trim() || "the uploaded garment"}`
      : outfit.length === 2
        ? `Generated with AI: you wearing the ${outfit[0].name} with the ${outfit[1].name}`
        : `Generated with AI: you wearing the ${outfit[0]?.name ?? "the garment"} in ${outfit[0]?.colourName ?? ""}`;

  return (
    <>
      {/* Editorial hero and catalog now live on / and /collection. */}

        <section id="studio" aria-labelledby="studio-heading" className="scroll-mt-44 pb-10">
          <h2 id="studio-heading" className="sr-only">
            Try-on studio
          </h2>

          <div className="flex flex-col lg:flex-row">
            {sidebarOpen && (
              <button
                type="button"
                aria-label="Close controls"
                onClick={closeSidebar}
                className="fixed inset-0 z-40 bg-ink/40 lg:hidden"
              />
            )}
            <aside
              id="studio-controls"
              aria-label="Studio controls"
              className={`fixed inset-y-0 left-0 z-50 flex w-[85vw] max-w-[340px] shrink-0 -translate-x-full flex-col overflow-hidden border-r border-soft bg-paper shadow-2xl transition-transform duration-300 ease-in-out motion-reduce:transition-none lg:sticky lg:top-16 lg:z-10 lg:h-[calc(100dvh-4rem)] lg:max-w-none lg:translate-x-0 lg:shadow-none lg:transition-[width] ${
                sidebarOpen ? "translate-x-0 lg:w-[340px]" : "lg:w-16"
              }`}
            >
              <div
                className={`${sidebarOpen ? "block" : "hidden"} h-full w-full space-y-6 overflow-y-auto px-4 pb-24 pt-4 lg:w-[340px]`}
              >
                <PersonPicker
                  headerAction={
                    <button
                      ref={hideControlsRef}
                      type="button"
                      onClick={closeSidebar}
                      aria-expanded={sidebarOpen}
                      aria-controls="studio-controls"
                      className="inline-flex shrink-0 items-center justify-center rounded-lg border border-inputline bg-white px-2.5 py-2 font-bold shadow-[0_1px_3px_rgba(25,20,16,0.06)] transition-colors duration-150 hover:bg-stone"
                    >
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 24 24"
                        className="h-4 w-4"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="m11 7-5 5 5 5" />
                        <path d="m18 7-5 5 5 5" />
                      </svg>
                      <span className="sr-only">Hide controls</span>
                    </button>
                  }
                  variant={mode}
                  source={personSource}
                  demoId={demoId}
                  onDemoChange={(id) => {
                    setDemoId(id);
                    setPersonSource("demo");
                    clearActivePreview();
                    const tone = skinToneForDemoModel(id);
                    notifyColourMatch({
                      profileId: profileForDemoModel(id).id,
                      source: "demo",
                      toneHex: tone.hex,
                      toneLabel: tone.label,
                      presentation: presentationForDemoModel(id),
                    });
                    resetAttempt();
                    // Back to the single-image Before of the new model, with
                    // standard instruction text (no stale preview banner).
                    setViewMode("before");
                    setAnnouncement(standardAnnouncement());
                  }}
                />
              <section aria-labelledby="recent-previews-heading" className="mt-6">
                  <h3
                    id="recent-previews-heading"
                    tabIndex={-1}
                    className="font-display text-2xl font-medium"
                  >
                    Recent previews
                  </h3>
                  {historyItems.length === 0 ? (
                    <p className="mt-2 text-sm leading-relaxed text-muted">
                      {mode === "retailer"
                        ? "Generated garment previews will appear here so you can compare them."
                        : "Your generated looks will appear here so you can switch back and compare."}
                    </p>
                  ) : (
                    <ul className="mt-3 space-y-2">
                      {historyItems.map((item) => (
                        <li key={item.id} className="group relative">
                          <button
                              type="button"
                              onClick={() => restoreHistoryItem(item)}
                              disabled={working}
                              aria-label={`Show preview: ${item.garmentLabel} on ${item.modelLabel}`}
                              aria-current={item.id === activeHistoryId ? "true" : undefined}
                              className={`flex w-full items-center gap-2.5 rounded-lg border bg-white p-1.5 pr-8 text-left shadow-sm outline-none transition-colors duration-150 hover:border-[#6B5E3F] focus-visible:ring-1 focus-visible:ring-[#6B5E3F] disabled:cursor-not-allowed disabled:opacity-60 ${
                                item.id === activeHistoryId
                                  ? "border-[#6B5E3F]"
                                  : "border-black/10"
                              }`}
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={item.resultUrl}
                                alt=""
                                className="h-11 w-9 shrink-0 rounded border border-[#E5E0D8] object-cover"
                              />
                              <span className="min-w-0 border-0 outline-none ring-0">
                                <span className="block truncate text-sm font-bold text-ink">
                                  {item.garmentLabel}
                                </span>
                                <span className="block truncate text-xs text-muted">
                                  {item.modelLabel}
                                </span>
                              </span>
                          </button>
                          <div
                            data-recent-menu={item.id}
                            className="absolute inset-y-0 right-2 flex items-center"
                          >
                            <button
                              type="button"
                              disabled={working}
                              aria-label={`More actions for ${item.garmentLabel}`}
                              aria-haspopup="menu"
                              aria-expanded={recentMenuId === item.id}
                              onMouseDown={(e) => {
                                // Keep the click from moving focus (and
                                // auto-scrolling the sidebar) to the button.
                                e.preventDefault();
                              }}
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                if (recentMenuId === item.id) {
                                  setRecentMenuId(null);
                                  return;
                                }
                                const rect =
                                  e.currentTarget.getBoundingClientRect();
                                const menuWidth = 144;
                                const left =
                                  rect.right + 8 + menuWidth <=
                                  window.innerWidth - 8
                                    ? rect.right + 8
                                    : Math.max(8, rect.left - menuWidth - 8);
                                setMenuPos({
                                  left,
                                  top: Math.max(
                                    48,
                                    Math.min(
                                      rect.top + rect.height / 2,
                                      window.innerHeight - 48,
                                    ),
                                  ),
                                });
                                setRecentMenuId(item.id);
                              }}
                              className={`flex h-7 w-7 items-center justify-center rounded-full border-0 bg-transparent text-ink outline-none transition-opacity duration-150 hover:bg-stone focus-visible:opacity-100 focus-visible:ring-1 focus-visible:ring-[#6B5E3F] group-focus-within:opacity-100 group-hover:opacity-100 disabled:cursor-not-allowed disabled:opacity-0 ${
                                recentMenuId === item.id ? "opacity-100" : "opacity-0"
                              }`}
                            >
                              <svg
                                aria-hidden="true"
                                viewBox="0 0 24 24"
                                className="h-4 w-4"
                                fill="currentColor"
                              >
                                <circle cx="12" cy="5" r="1.8" />
                                <circle cx="12" cy="12" r="1.8" />
                                <circle cx="12" cy="19" r="1.8" />
                              </svg>
                            </button>
                            {recentMenuId === item.id &&
                              menuPos &&
                              createPortal(
                                <div
                                  ref={(el) => {
                                    el
                                      ?.querySelector<HTMLButtonElement>(
                                        '[role="menuitem"]',
                                      )
                                      ?.focus({ preventScroll: true });
                                  }}
                                  role="menu"
                                  aria-label="Preview actions"
                                  data-recent-menu={item.id}
                                  style={{
                                    left: menuPos.left,
                                    top: menuPos.top,
                                  }}
                                  className="fixed z-50 w-36 -translate-y-1/2 rounded-xl border border-[#E5E0D8] bg-white p-1 shadow-xl"
                                >
                                  <button
                                    type="button"
                                    role="menuitem"
                                    onClick={(e) => {
                                      e.preventDefault();
                                      e.stopPropagation();
                                      setRecentMenuId(null);
                                      setRenameDraft(item.garmentLabel);
                                      setRenameTarget(item);
                                    }}
                                    className="block w-full rounded-lg px-3 py-2 text-left text-sm font-bold text-ink transition-colors duration-150 hover:bg-stone"
                                  >
                                    Rename
                                  </button>
                                  <button
                                    type="button"
                                    role="menuitem"
                                    onClick={(e) => {
                                      e.preventDefault();
                                      e.stopPropagation();
                                      deleteRecentItem(item);
                                    }}
                                    className="block w-full rounded-lg px-3 py-2 text-left text-sm font-bold text-red-700 transition-colors duration-150 hover:bg-stone"
                                  >
                                    Delete
                                  </button>
                                </div>,
                                document.body,
                              )}
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
              </section>
              </div>

              {/* Collapsed icon rail (desktop): expand + jump to a step */}
              <div
                className={`h-full w-16 flex-col items-center gap-2 px-2 py-3 ${
                  sidebarOpen ? "hidden" : "hidden lg:flex"
                }`}
              >
                <button
                  ref={openControlsRailRef}
                  type="button"
                  onClick={openSidebar}
                  aria-label="Open controls"
                  aria-expanded={sidebarOpen}
                  aria-controls="studio-controls"
                  title="Open controls"
                  className="flex h-11 w-11 items-center justify-center rounded-lg text-ink transition-colors duration-150 hover:bg-stone"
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
                    <path d="m6 7 5 5-5 5" />
                    <path d="m13 7 5 5-5 5" />
                  </svg>
                </button>
                <button
                  type="button"
                  onClick={() => jumpToStep(1)}
                  aria-label="Open controls at step 1, who is trying it on"
                  title="Person"
                  className="flex h-11 w-11 items-center justify-center rounded-lg text-ink transition-colors duration-150 hover:bg-stone"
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
                    <circle cx="12" cy="8" r="3.5" />
                    <path d="M5 20c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5" />
                  </svg>
                </button>
                <button
                  type="button"
                  onClick={() => jumpToStep(2)}
                  aria-label={
                    mode === "retailer"
                      ? "Open controls at step 2, your garment"
                      : "Open controls at recent previews"
                  }
                  title={mode === "retailer" ? "Garment" : "Recent previews"}
                  className="flex h-11 w-11 items-center justify-center rounded-lg text-ink transition-colors duration-150 hover:bg-stone"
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
                    {mode === "retailer" ? (
                      <path d="M9 4 4 7l2 4 2-1v10h8V10l2 1 2-4-5-3a3 3 0 0 1-6 0Z" />
                    ) : (
                      <>
                        <path d="M3 12a9 9 0 1 0 2.6-6.4L3 8" />
                        <path d="M3 3v5h5" />
                        <path d="M12 7v5l3 2" />
                      </>
                    )}
                  </svg>
                </button>
                <div aria-hidden="true" className="flex-1" />
              </div>
            </aside>

            <div className="min-w-0 flex-1 px-4 pb-6 pt-5 sm:px-6 lg:px-10 lg:pb-8 lg:pt-5">
              {header}
              <div className="flex items-center gap-3">
                {/* Small screens only (lg:hidden): on desktop the collapsed
                    rail's » button already reopens controls in the same spot. */}
                {!sidebarOpen && (
                  <button
                    ref={openControlsRef}
                    type="button"
                    onClick={openSidebar}
                    aria-expanded={sidebarOpen}
                    aria-controls="studio-controls"
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-inputline bg-white px-3 py-1.5 text-sm font-bold shadow-[0_1px_3px_rgba(25,20,16,0.06)] transition-colors duration-150 hover:bg-stone lg:hidden"
                  >
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 24 24"
                      className="h-4 w-4"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <rect x="3" y="4" width="18" height="16" rx="2" />
                      <path d="M9 4v16" />
                    </svg>
                    Open controls
                  </button>
                )}
              </div>

              {/* Screen-reader status only — no visible heading/helper above
                  the preview canvas, so the studio opens straight onto it. */}
              <p aria-live="polite" aria-atomic="true" className="sr-only">
                {announcement}
              </p>
              <div className="flex flex-wrap items-start gap-6 lg:gap-8">
              <div
                className={`w-full min-w-0 transition-[max-width] duration-300 ease-in-out motion-reduce:transition-none ${canvasMaxWidth}`}
              >
              <div
                ref={previewCanvasRef}
                className={`mt-4 w-full transition-[max-width] duration-300 ease-in-out motion-reduce:transition-none ${canvasMaxWidth}`}
              >
                
                {mode === "consumer" && (
                  <input
                    ref={personInputRef}
                    id="person-photo"
                    type="file"
                    accept="image/jpeg,image/png"
                    aria-label="Upload your photo, JPEG or PNG"
                    aria-describedby="person-photo-hint"
                    onChange={(e) => handlePersonFile(e.target.files?.[0] ?? null)}
                    className="peer sr-only"
                  />
                )}
                {mode === "retailer" && (
                  <input
                    ref={retailerModelInputRef}
                    id="retailer-model-photo"
                    type="file"
                    accept="image/jpeg,image/png"
                    aria-label="Upload your own model photo, JPEG or PNG"
                    aria-describedby="retailer-model-photo-hint"
                    onChange={(e) => handlePersonFile(e.target.files?.[0] ?? null)}
                    className="peer sr-only"
                  />
                )}
                {working ? (
                  <div className="relative flex h-[380px] max-h-[55vh] w-full items-center justify-center overflow-hidden rounded-xl border border-soft bg-[#F4F1EA] shadow-sm sm:h-[520px]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={beforeSrc} alt="" className="absolute inset-0 h-full w-full object-contain opacity-90" />
                    <div aria-hidden="true" className="absolute inset-0 backdrop-blur-[2px]" />
                    <div aria-hidden="true" className="absolute inset-0 bg-[#FAF8F5]/15" />
                    <div aria-hidden="true" className="faya-shimmer absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-[#6B5E3F]/15 to-transparent" />
                  </div>
                ) : viewerAfterSrc ? (
                  <div className="relative">
                    <div className="relative flex h-[380px] max-h-[55vh] w-full items-center justify-center overflow-hidden rounded-xl border border-soft bg-[#F4F1EA] shadow-sm sm:h-[520px]">
                      <div
                        key={`${viewerBeforeSrc}|${viewerAfterSrc}`}
                        className={`h-full w-full transition-[filter] duration-700 ease-out ${
                          resultBlurred ? "blur-md" : "blur-0"
                        }`}
                      >
                        <BeforeAfter
                          key={revealSweepId}
                          beforeSrc={viewerBeforeSrc}
                          beforeAlt={beforeAlt}
                          afterSrc={viewerAfterSrc}
                          afterAlt={afterAlt}
                          sweep={revealSweepId > 0 && viewMode === "compare"}
                          sweepMs={700}
                          lockedSplit={
                            viewMode === "before" ? 100 : viewMode === "after" ? 0 : undefined
                          }
                          fit="contain"
                          frameClassName="h-full w-full"
                        />
                      </div>
                      <button
                        ref={expandBtnRef}
                        type="button"
                        onClick={() => setLightboxOpen(true)}
                        aria-label="View full-size preview"
                        className="absolute bottom-3 right-3 z-20 grid h-10 w-10 place-items-center rounded-full bg-paper/95 text-ink shadow-sm transition-colors duration-150 hover:bg-paper focus-visible:outline focus-visible:outline-3 focus-visible:outline-accent focus-visible:outline-offset-2"
                      >
                        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M15 3h6v6" />
                          <path d="m21 3-7 7" />
                          <path d="m9 21-6-6" />
                          <path d="M3 15v6h6" />
                        </svg>
                      </button>
                    </div>
                    <div
                      role="group"
                      aria-label="Preview view"
                      className="mt-3 flex w-fit max-w-full rounded-full border border-soft bg-white p-1 shadow-sm"
                    >
                      {(
                        [
                          ["before", "Before"],
                          ["compare", "Compare"],
                          ["after", "After"],
                        ] as const
                      ).map(([value, label]) => (
                        <button
                          key={value}
                          type="button"
                          aria-pressed={viewMode === value}
                          onClick={() => setViewMode(value)}
                          className={`rounded-full px-4 py-1.5 font-bold transition-colors duration-150 focus-visible:outline focus-visible:outline-3 focus-visible:outline-accent focus-visible:outline-offset-2 ${
                            viewMode === value
                              ? "bg-ink text-paper"
                              : "text-ink hover:text-accent-deep"
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    {mode === "consumer" && (
                      <button
                        type="button"
                        onClick={() => personInputRef.current?.click()}
                        aria-label="Change photo — upload a new photo"
                        className="absolute right-3 top-3 z-20 rounded-md bg-paper/95 px-3 py-1.5 text-sm font-bold shadow-sm transition-colors duration-150 hover:bg-paper"
                      >
                        Change photo
                      </button>
                    )}
                  </div>
                ) : hasPerson ? (
                  <div
                    onDragOver={handleCanvasDragOver}
                    onDragLeave={handleCanvasDragLeave}
                    onDrop={handleCanvasDrop}
                    className={`relative flex h-[380px] max-h-[55vh] w-full items-center justify-center overflow-hidden rounded-xl border border-soft bg-[#F4F1EA] shadow-sm sm:h-[520px] ${
                      canvasDrag
                        ? "ring-2 ring-accent ring-offset-2"
                        : ""
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={beforeSrc}
                      alt={beforeAlt}
                      onError={() => setPersonPreview(null)}
                      className="absolute inset-0 h-full w-full object-contain"
                    />
                    {mode === "consumer" && (
                      <button
                        type="button"
                        onClick={() => personInputRef.current?.click()}
                        aria-label="Change photo — upload a new photo"
                        className="absolute bottom-3 right-3 rounded-md bg-paper/95 px-3 py-1.5 text-sm font-bold shadow-sm transition-colors duration-150 hover:bg-paper"
                      >
                        Change photo
                      </button>
                    )}
                    {mode === "retailer" && (
                      <button
                        type="button"
                        onClick={() => retailerModelInputRef.current?.click()}
                        aria-label="Upload your own model photo"
                        className="absolute bottom-3 right-3 z-20 rounded-md bg-paper/95 px-3 py-1.5 text-sm font-bold shadow-sm transition-colors duration-150 hover:bg-paper"
                      >
                        Upload your own model photo
                      </button>
                    )}
                    {/* AI labelling lives in the footer and the caption below the studio */}
                  </div>
                ) : (
                  <label
                    htmlFor={mode === "retailer" ? "retailer-model-photo" : "person-photo"}
                    onDragOver={handleCanvasDragOver}
                    onDragLeave={handleCanvasDragLeave}
                    onDrop={handleCanvasDrop}
                    className={`flex h-[380px] max-h-[55vh] w-full cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-8 text-center shadow-sm transition-colors duration-150 peer-focus-visible:outline peer-focus-visible:outline-3 peer-focus-visible:outline-accent peer-focus-visible:outline-offset-2 sm:h-[520px] ${
                      canvasDrag
                        ? "border-accent bg-stone"
                        : mode === "retailer"
                          ? "border-[#D6CFC2] bg-[#F4F1EA] hover:border-[#6B5E3F]"
                          : "border-inputline bg-stone/60 hover:border-accent/60"
                    }`}
                  >
                    <span className="font-display text-2xl font-medium leading-tight">
                      {mode === "retailer" ? "Upload a model photo" : "Upload your photo"}
                    </span>
                    <span
                      id={mode === "retailer" ? "retailer-model-photo-hint" : "person-photo-hint"}
                      className="mt-2 max-w-xs text-base leading-relaxed text-muted"
                    >
                      {mode === "retailer"
                        ? "Adults only, please. JPEG or PNG. Seated is perfect, and a clear front-facing photo works best. You can also drop it here."
                        : "Adults only, please. JPEG or PNG — seated is perfect, and a clear front-facing photo works best. You can also drop it here."}
                    </span>
                    <span
                      className={
                        mode === "retailer"
                          ? "mt-4 inline-block rounded-lg bg-[#1A1817] px-5 py-2.5 font-bold text-white"
                          : "mt-4 inline-block rounded-lg bg-ink px-4 py-2 font-bold text-paper"
                      }
                    >
                      Choose a photo
                    </span>
                    <span className="mt-3 text-sm text-muted">or pick a demo model</span>
                  </label>
                )}
              </div>

              <div
                className={`mt-5 flex w-full gap-3 transition-[max-width] duration-300 ease-in-out motion-reduce:transition-none ${canvasMaxWidth}`}
              >
                <button
                  type="button"
                  onClick={handlePrimaryAction}
                  disabled={working}
                  aria-describedby="try-on-hint"
                  className="inline-flex flex-1 items-center justify-center gap-2.5 rounded-lg bg-accent px-6 py-4 text-xl font-bold text-white shadow-sm transition-colors duration-150 hover:bg-accent-deep disabled:cursor-wait disabled:opacity-70"
                >
                  {working ? (
                    <>
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 24 24"
                        fill="none"
                        className="h-5 w-5 shrink-0 animate-spin motion-reduce:animate-none"
                      >
                        <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
                        <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                      </svg>
                      Generating…
                    </>
                  ) : mode === "retailer" ? (
                    "Preview this garment"
                  ) : (
                    "See it on me"
                  )}
                </button>
                {mode === "retailer" && resultUrl && !working && (
                  <button
                    type="button"
                    onClick={() => void downloadResult()}
                    aria-label="Download this preview"
                    className="shrink-0 rounded-lg border border-inputline bg-white px-4 py-4 font-bold text-ink shadow-sm transition-colors duration-150 hover:bg-stone"
                  >
                    Download look
                  </button>
                )}
              </div>
              <p
                id="try-on-hint"
                className={`mt-2 text-base transition-[max-width] duration-300 ease-in-out motion-reduce:transition-none ${canvasMaxWidth}`}
              >
                {tryHint}
              </p>

              {mode === "consumer" && (
                <>
                  <p className="mt-4 text-sm text-muted">
                    Preview images in this studio are generated with AI. Consent is asked once,
                    on this device, before your first live try-on.
                  </p>
                </>
              )}
              </div>

              {mode === "retailer" && (
                <aside
                  aria-label="Your garment, audio description and privacy"
                  className="flex w-80 max-w-full shrink-0 flex-col gap-4"
                >
                  <RetailerGarment
                    file={retailerFile}
                    onFileChange={handleRetailerFile}
                    title={retailerTitle}
                    onTitleChange={(title) => {
                      setRetailerTitle(title);
                      resetAttempt();
                    }}
                    previewUrl={retailerPreview}
                  />
                  {showAudioStylist && (
                    <AudioStylist
                      key={speechScript}
                      script={speechScript}
                      garmentName="garment preview"
                    />
                  )}
                  <div>
                    <p className="text-sm text-muted">
                      Preview images in this studio are generated with AI. Consent is asked once,
                      on this device, before your first live try-on.
                    </p>
                  </div>
                </aside>
              )}

              {mode === "consumer" && (
                <aside
                  aria-labelledby="outfit-heading"
                  className="h-fit w-80 max-w-full shrink-0 rounded-xl border border-soft bg-white p-4 shadow-[0_1px_3px_rgba(25,20,16,0.06)]"
                >
                  <h3 id="outfit-heading" className="font-display text-xl font-medium">
                    Your outfit
                  </h3>

                  <div className="mt-3 space-y-3">
                    {fullGarment ? (
                      slotCard("full", fullGarment)
                    ) : (
                      <>
                        {topGarment ? slotCard("top", topGarment) : addSlotPrompt("top")}
                        {bottomGarment
                          ? slotCard("bottom", bottomGarment)
                          : addSlotPrompt("bottom")}
                      </>
                    )}
                  </div>

                  <div className="mt-4 border-t border-soft pt-3">
                    <p className="flex items-baseline justify-between">
                      <span className="text-sm font-bold text-muted">Total</span>
                      <span className="text-lg font-bold">
                        {formatPrice(outfitTotal, currency, lang)}
                      </span>
                    </p>
                    {outfitTags.length > 0 && (
                      <ul aria-label="Fit tags" className="mt-2 flex flex-wrap gap-1.5">
                        {outfitTags.map((tag) => (
                          <li
                            key={tag}
                            className="rounded bg-stone px-2 py-0.5 text-xs font-bold text-ink"
                          >
                            {tag}
                          </li>
                        ))}
                      </ul>
                    )}
                    {outfit.length === 0 && (
                      <p className="mt-1 text-sm text-muted">
                        Add a top, a bottom, or a dress to build your look.
                      </p>
                    )}
                  </div>

                  {showAudioStylist && (
                    <div className="mt-4">
                      <AudioStylist
                        key={speechScript}
                        script={speechScript}
                        garmentName={outfitLabel || "your outfit"}
                      />
                    </div>
                  )}

                  <div className="mt-4 flex gap-2 border-t border-soft pt-3">
                    <button
                      type="button"
                      onClick={() => void downloadResult()}
                      disabled={!resultUrl || working}
                      aria-label={
                        outfit.length
                          ? `Download this look: ${outfitLabel}`
                          : "Download this look"
                      }
                      className="flex-1 rounded-lg border border-inputline bg-white px-3 py-2.5 text-sm font-bold text-ink shadow-sm transition-colors duration-150 hover:bg-stone disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Download look
                    </button>
                    <button
                      type="button"
                      onClick={toggleOutfitSaved}
                      disabled={outfit.length === 0}
                      aria-pressed={outfitSaved}
                      aria-label={
                        outfitSaved
                          ? "Remove outfit from saved looks"
                          : "Save this outfit to saved looks"
                      }
                      className={`flex-1 rounded-lg px-3 py-2.5 text-sm font-bold shadow-sm transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50 ${
                        outfitSaved
                          ? "bg-accent text-white hover:bg-accent-deep"
                          : "border border-inputline bg-white text-ink hover:bg-stone"
                      }`}
                    >
                      {outfitSaved ? "Outfit saved" : "Save outfit"}
                    </button>
                  </div>
                </aside>
              )}
            </div>
          </div>
        </div>
        </section>

      {lightboxOpen && viewerAfterSrc && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Full-size preview"
          className="fixed inset-0 z-[70] flex items-center justify-center bg-ink/85 p-4 sm:p-8"
          onClick={closeLightbox}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={viewerAfterSrc}
            alt={afterAlt}
            className="max-h-full max-w-full rounded-xl object-contain shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />
          <button
            type="button"
            autoFocus
            onClick={closeLightbox}
            aria-label="Close full-size preview"
            className="absolute right-4 top-4 grid h-11 w-11 place-items-center rounded-full bg-paper text-2xl font-bold leading-none text-ink shadow-lg transition-colors duration-150 hover:bg-white focus-visible:outline focus-visible:outline-3 focus-visible:outline-accent focus-visible:outline-offset-2"
          >
            <span aria-hidden="true">×</span>
          </button>
        </div>
      )}

      {showToast && errorMessage && (
        <div
          role="alert"
          aria-live="assertive"
          className="fixed bottom-20 left-4 right-4 z-50 sm:left-auto sm:w-96"
        >
          <div
            className={`flex items-start gap-3 rounded-xl border border-accent-deep/40 bg-white p-4 shadow-lg transition-opacity duration-300 motion-reduce:transition-none ${toastClosing ? "opacity-0" : "opacity-100"}`}
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="mt-0.5 h-6 w-6 shrink-0 text-accent-deep"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
            <div className="flex-1">
              <p className="font-bold text-accent-deep">{errorMessage}</p>
              <button
                type="button"
                onClick={handlePrimaryAction}
                className="mt-2 rounded-full bg-accent px-3.5 py-1.5 text-sm font-bold text-white shadow-sm transition-colors duration-150 hover:bg-accent-deep"
              >
                Try again
              </button>
            </div>
            <button
              type="button"
              onClick={closeToast}
              aria-label="Dismiss error"
              className="shrink-0 rounded-md p-1 text-accent-deep transition-colors duration-150 hover:bg-stone"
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
        </div>
      )}

      <GarmentPicker
        target={picker?.target ?? null}
        garments={GARMENTS}
        selectedIds={{ top: topId, bottom: bottomId, full: fullId }}
        onPick={applyOutfitPick}
        onRemove={removeFromSlot}
        onClose={closePicker}
      />

      {renameTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-[2px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setRenameTarget(null);
          }}
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby="rename-preview-title"
            onSubmit={(e) => {
              e.preventDefault();
              saveRename();
            }}
            className="w-full max-w-sm rounded-2xl border border-black/10 bg-[#FAF8F5] p-6 shadow-xl"
          >
            <h3
              id="rename-preview-title"
              className="text-lg font-semibold text-[#1A1817]"
            >
              Rename preview
            </h3>
            <label htmlFor="rename-preview-input" className="sr-only">
              Preview name
            </label>
            <input
              id="rename-preview-input"
              autoFocus
              value={renameDraft}
              maxLength={60}
              onChange={(e) => setRenameDraft(e.target.value)}
              onFocus={(e) => e.currentTarget.select()}
              className="mt-4 w-full rounded-xl border border-black/15 bg-white px-4 py-2.5 text-[#1A1817] outline-none ring-0 [box-shadow:none]! [outline:none]! focus:border-[#6B5E3F] focus:ring-0"
            />
            <p aria-hidden="true" className="mt-1.5 text-right text-xs text-muted">
              {renameDraft.length}/60
            </p>
            <div className="mt-4 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setRenameTarget(null)}
                className="rounded-full px-4 py-2 text-sm font-bold text-ink transition-colors duration-150 hover:bg-stone"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={
                  !renameDraft.trim() ||
                  renameDraft.trim() === renameTarget.garmentLabel
                }
                className="rounded-full bg-[#6B5E3F] px-4 py-2 text-sm font-bold text-white transition-opacity duration-150 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Rename
              </button>
            </div>
          </form>
        </div>
      )}

      <ConsentNotice
        open={consentOpen}
        onAgree={handleConsentAgree}
        onClose={() => setConsentOpen(false)}
      />
    </>
  );
}
