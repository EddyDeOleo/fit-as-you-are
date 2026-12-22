"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { DragEvent } from "react";
import AudioStylist from "./AudioStylist";
import { useAccess } from "./AccessProvider";
import BeforeAfter from "./BeforeAfter";
import ByokKey from "./ByokKey";
import ConsentNotice from "./ConsentNotice";
import PersonPicker from "./PersonPicker";
import RetailerGarment from "./RetailerGarment";
import SelectedGarment from "./SelectedGarment";
import { DEMO_MODELS, GARMENTS, garmentSpeechScript } from "@/lib/catalog";
import { clothsyKeyHeaders } from "@/lib/byok";
import { clearStoredConsent, hasStoredConsent, storeConsent } from "@/lib/consent";
import { shrinkImage } from "@/lib/image";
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

const SMALL_SCREEN_QUERY = "(max-width: 1023px)";

function subscribeSmallScreen(onChange: () => void) {
  const query = window.matchMedia(SMALL_SCREEN_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function getSmallScreenSnapshot() {
  return window.matchMedia(SMALL_SCREEN_QUERY).matches;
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
};

export default function Studio({ fixedMode, initialGarmentId }: StudioProps) {
  const mode = fixedMode;

  const [consentOpen, setConsentOpen] = useState(false);
  const [consentVersion, setConsentVersion] = useState(0);
  const subscribeConsent = useCallback((onStoreChange: () => void) => {
    window.addEventListener("storage", onStoreChange);
    return () => window.removeEventListener("storage", onStoreChange);
  }, []);
  // Re-read after same-tab agree/reset via consentVersion; server snapshot is false.
  void consentVersion;
  const consentGiven = useSyncExternalStore(
    subscribeConsent,
    () => hasStoredConsent(),
    () => false,
  );

  const { unlocked } = useAccess();

  const [personSource, setPersonSource] = useState<PersonSource>("upload");
  const [demoId, setDemoId] = useState(DEMO_MODELS[0].id);
  const [personFile, setPersonFile] = useState<File | null>(null);
  const [personPreview, setPersonPreview] = useState<string | null>(null);

  const initialGarment =
    GARMENTS.find((g) => g.id === initialGarmentId) ?? GARMENTS[0];
  const [garmentId, setGarmentId] = useState(initialGarment.id);
  const [retailerFile, setRetailerFile] = useState<File | null>(null);
  const [retailerTitle, setRetailerTitle] = useState("");
  const [retailerPreview, setRetailerPreview] = useState<string | null>(null);

  const [phase, setPhase] = useState<Phase>("idle");
  const [announcement, setAnnouncement] = useState(() => {
    const preselected = GARMENTS.find((g) => g.id === initialGarmentId);
    return preselected
      ? `${preselected.name} is loaded in the studio. Upload your photo or pick a demo model, then press See it on me.`
      : "Upload your photo above, or pick a demo model, choose a garment, then press See it on me. Your preview will appear here.";
  });
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  // No preloaded result: the preview starts empty until a live try-on finishes
  // (the home hero keeps its own locked showcase pair).
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [resultBlurred, setResultBlurred] = useState(false);
  const [canvasDrag, setCanvasDrag] = useState(false);
  const [toastDismissed, setToastDismissed] = useState<string | null>(null);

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
  const hideControlsRef = useRef<HTMLButtonElement>(null);

  const requestIdRef = useRef<string | null>(null);
  const attemptRef = useRef(0);
  const personInputRef = useRef<HTMLInputElement>(null);

  const selectedGarment = useMemo(
    () => GARMENTS.find((g) => g.id === garmentId) ?? GARMENTS[0],
    [garmentId],
  );
  const selectedModel = useMemo(
    () => DEMO_MODELS.find((m) => m.id === demoId) ?? DEMO_MODELS[0],
    [demoId],
  );
  // Catalog browsing lives on /collection; this studio receives its garment via props.

  const beforeSrc =
    mode === "consumer" && personSource === "upload" && personPreview
      ? personPreview
      : selectedModel.imageSrc;
  const beforeAlt =
    mode === "consumer" && personSource === "upload"
      ? "Your original photo, before the AI try-on"
      : `Before: ${selectedModel.description}`;

  const hasPerson =
    mode === "retailer" ||
    personSource === "demo" ||
    (personSource === "upload" && personPreview !== null);

  const speechScript = useMemo(() => {
    if (mode === "retailer") {
      const name = retailerTitle.trim() || "your garment";
      return `Retailer preview: ${name}, shown on a seated demo model. Upload a clear flat-lay or hanger photo for the most accurate preview, and name the colour and garment type so the fit lands well.`;
    }
    return garmentSpeechScript(selectedGarment);
  }, [mode, retailerTitle, selectedGarment]);

  // Consent is read via useSyncExternalStore above (no mount effect needed).

  // Access unlock state comes from AccessProvider (probes /api/access on mount).

  // Object-URL previews are created in the change handlers below and
  // revoked when replaced or on unmount.
  const personPreviewRef = useRef<string | null>(null);
  const retailerPreviewRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      if (personPreviewRef.current) URL.revokeObjectURL(personPreviewRef.current);
      if (retailerPreviewRef.current) URL.revokeObjectURL(retailerPreviewRef.current);
    };
  }, []);

  // Error toast auto-dismisses after 8s (the close button dismisses sooner).
  useEffect(() => {
    if (!errorMessage || phase !== "error") return;
    const timer = setTimeout(() => setToastDismissed(errorMessage), 8000);
    return () => clearTimeout(timer);
  }, [errorMessage, phase]);

  function closeSidebar() {
    setSidebarChoice(false);
    // The reopen button mounts with the closed state — move focus to it.
    setTimeout(() => openControlsRef.current?.focus(), 0);
  }

  function openSidebar() {
    setSidebarChoice(true);
    setTimeout(() => hideControlsRef.current?.focus(), 0);
  }

  function handlePersonFile(file: File | null) {
    if (personPreviewRef.current) URL.revokeObjectURL(personPreviewRef.current);
    const url = file ? URL.createObjectURL(file) : null;
    personPreviewRef.current = url;
    setPersonPreview(url);
    setPersonFile(file);
    if (file) setPersonSource("upload");
    resetAttempt();
  }

  function handleCanvasDragOver(e: DragEvent) {
    if (mode !== "consumer") return;
    e.preventDefault();
    setCanvasDrag(true);
  }

  function handleCanvasDragLeave() {
    setCanvasDrag(false);
  }

  function handleCanvasDrop(e: DragEvent) {
    if (mode !== "consumer") return;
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
    resetAttempt();
  }

  /** Any selection change invalidates the old result and its idempotency key. */
  function resetAttempt() {
    requestIdRef.current = null;
    setResultUrl(null);
    setResultBlurred(false);
    setErrorMessage(null);
    if (phase !== "working") setPhase("idle");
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

  function handleResetConsent() {
    clearStoredConsent();
    setConsentVersion((v) => v + 1);
    setAnnouncement("Your saved consent was cleared. We'll ask again before your next live try-on.");
  }

  /** Download the generated look through /api/download, which fetches the
   *  remote Clothsy image server-side (browser CORS would block a direct
   *  blob download). A probe fetch first so failures land on the toast. */
  async function downloadResult() {
    if (!resultUrl) return;
    const slug = mode === "retailer" ? "retailer-preview" : selectedGarment.id;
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
      setAnnouncement("");
    }
  }

  function prerequisiteProblem(consentOk: boolean = consentGiven): string | null {
    if (!consentOk) return "We'll ask for adult consent before your first live try-on — just once.";
    if (!unlocked) return "Enter the access code from the header to use live try-on. Browsing works without it.";
    if (mode === "consumer" && personSource === "upload" && !personFile) {
      return "Choose your photo, or switch back to a demo model.";
    }
    if (mode === "retailer" && !retailerFile) return "Upload one garment photo to preview.";
    if (mode === "retailer" && !retailerTitle.trim()) {
      return "Give your garment a short name, like “Rust linen shirt”.";
    }
    return null;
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
      // The alert below speaks the detail; keep the live region from repeating it.
      setAnnouncement("");
      return;
    }

    const attempt = ++attemptRef.current;
    requestIdRef.current ??= newRequestId();
    setPhase("working");
    setErrorMessage(null);
    setResultUrl(null);
    setAnnouncement("Sending your photo and garment to Clothsy.");

    const isStale = () => attemptRef.current !== attempt;

    try {
      const form = new FormData();
      form.set("mode", mode);
      form.set("consent", "true");
      form.set("requestId", requestIdRef.current);
      form.set("personSource", mode === "retailer" ? "demo" : personSource);
      form.set("personId", demoId);
      if (mode === "consumer") {
        form.set("garmentId", garmentId);
        if (personSource === "upload" && personFile) {
          form.set("photo", await shrinkImage(personFile));
        }
      } else {
        form.set("garmentTitle", retailerTitle.trim());
        if (retailerFile) form.set("garmentFile", await shrinkImage(retailerFile));
      }

      // Bound the create call so a hung connection can't spin forever; a
      // retry reuses the same Idempotency-Key, so it never double-charges.
      const createController = new AbortController();
      const createTimer = setTimeout(() => createController.abort(), 60_000);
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

      setAnnouncement(
        "Generating your virtual try-on. This usually takes 20–30 seconds. We'll let you know when it's ready.",
      );

      const deadline = Date.now() + 150_000;
      while (Date.now() < deadline) {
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
          const what =
            mode === "retailer"
              ? retailerTitle.trim() || "your garment"
              : selectedGarment.name;
          setAnnouncement(
            `Your preview is ready: ${what}, shown on the seated photo. Generated with AI. Use the comparison slider or press Listen for the full description.`,
          );
          return;
        }
        if (poll.status === "failed") {
          throw new Error(
            poll.message ??
              "Clothsy couldn't generate that preview from these photos. Try a clearer front-facing photo — failed previews aren't charged.",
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
      setAnnouncement("");
    }
  }

  const canvasMaxWidth = sidebarOpen ? "max-w-xl" : "max-w-2xl";
  const working = phase === "working";
  const showToast =
    phase === "error" && errorMessage !== null && toastDismissed !== errorMessage;
  const tryHint = working
    ? "Making your preview"
    : (prerequisiteProblem() ??
      "Ready when you are — about 20–30 seconds. Failed previews aren't charged.");

  const afterAlt =
    mode === "retailer"
      ? `Generated with AI: a demo model wearing ${retailerTitle.trim() || "the uploaded garment"}`
      : `Generated with AI: you wearing the ${selectedGarment.name} in ${selectedGarment.colourName}`;

  return (
    <>
      {/* Editorial hero and catalog now live on / and /collection. */}

        <section id="studio" aria-labelledby="studio-heading" className="scroll-mt-44 pb-10">
          <h2 id="studio-heading" className="sr-only">
            Try-on studio
          </h2>

          <div
            className={`flex flex-col gap-6 transition-[gap] duration-300 ease-in-out motion-reduce:transition-none lg:flex-row ${
              sidebarOpen ? "lg:gap-8" : "lg:gap-0"
            }`}
          >
            <aside
              id="studio-controls"
              aria-label="Studio controls"
              inert={!sidebarOpen}
              className={`w-full shrink-0 overflow-hidden transition-[width,opacity] duration-300 ease-in-out motion-reduce:transition-none ${
                sidebarOpen
                  ? "lg:w-[380px] lg:opacity-100"
                  : "hidden lg:block lg:w-0 lg:opacity-0 lg:pointer-events-none"
              }`}
            >
              <div className="w-full space-y-6 lg:w-[380px]">
                <div className="flex justify-end">
                  <button
                    ref={hideControlsRef}
                    type="button"
                    onClick={closeSidebar}
                    aria-expanded={sidebarOpen}
                    aria-controls="studio-controls"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-inputline bg-white px-3 py-1.5 text-sm font-bold shadow-[0_1px_3px_rgba(25,20,16,0.06)] transition-colors duration-150 hover:bg-stone"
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
                      <path d="m15 18-6-6 6-6" />
                    </svg>
                    Hide controls
                  </button>
                </div>

                <PersonPicker
                  variant={mode}
                  source={personSource}
                  demoId={demoId}
                  onDemoChange={(id) => {
                    setDemoId(id);
                    setPersonSource("demo");
                    resetAttempt();
                  }}
                />
              {mode === "retailer" ? (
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
              ) : (
                <SelectedGarment
                  garment={selectedGarment}
                  garments={GARMENTS}
                  onChange={(id) => {
                    setGarmentId(id);
                    resetAttempt();
                    const next = GARMENTS.find((g) => g.id === id);
                    if (next) {
                      setAnnouncement(
                        `${next.name} selected. Press See it on me when you're ready.`,
                      );
                    }
                  }}
                />
              )}
              {mode === "consumer" && <ByokKey />}
              </div>
            </aside>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-3">
                {!sidebarOpen && (
                  <button
                    ref={openControlsRef}
                    type="button"
                    onClick={openSidebar}
                    aria-expanded={sidebarOpen}
                    aria-controls="studio-controls"
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-inputline bg-white px-3 py-1.5 text-sm font-bold shadow-[0_1px_3px_rgba(25,20,16,0.06)] transition-colors duration-150 hover:bg-stone"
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
                <h3
                  id="preview-heading"
                  tabIndex={-1}
                  className="font-display text-2xl font-medium focus:outline-none"
                >
                  3 · Your preview
                </h3>
              </div>

              <p aria-live="polite" aria-atomic="true" className="mt-3 font-bold">
                {announcement}
              </p>
              <div
                className={`mx-auto mt-4 w-full transition-[max-width] duration-300 ease-in-out motion-reduce:transition-none ${canvasMaxWidth}`}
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
                {working ? (
                  <div className="relative aspect-[3/4] w-full overflow-hidden rounded-xl border border-soft bg-stone shadow-sm">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={beforeSrc} alt="" className="absolute inset-0 h-full w-full scale-105 object-cover object-top blur-md" />
                    <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-r from-transparent via-white/25 to-transparent motion-safe:animate-pulse" />
                    <span className="absolute bottom-3 left-3 rounded-md bg-paper/95 px-3 py-1.5 font-bold shadow-sm">
                      Generating your virtual try-on…
                    </span>
                  </div>
                ) : resultUrl ? (
                  <div className="relative">
                    <div
                      key={resultUrl}
                      className={`transition-[filter] duration-700 ease-out ${
                        resultBlurred ? "blur-md" : "blur-0"
                      }`}
                    >
                      <BeforeAfter
                        beforeSrc={beforeSrc}
                        beforeAlt={beforeAlt}
                        afterSrc={resultUrl}
                        afterAlt={afterAlt}
                      />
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
                    className={`relative aspect-[3/4] w-full overflow-hidden rounded-xl border border-soft bg-stone shadow-sm ${
                      canvasDrag && mode === "consumer"
                        ? "ring-2 ring-accent ring-offset-2"
                        : ""
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={beforeSrc} alt={beforeAlt} className="absolute inset-0 h-full w-full object-cover object-top" />
                    <span className="absolute bottom-3 left-3 rounded-md bg-paper/95 px-3 py-1.5 font-bold shadow-sm">
                      {mode === "retailer"
                        ? "Your garment preview will appear here"
                        : "Ready when you are — press See it on me"}
                    </span>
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
                    {/* AI labelling lives in the footer and the caption below the studio */}
                  </div>
                ) : (
                  <label
                    htmlFor="person-photo"
                    onDragOver={handleCanvasDragOver}
                    onDragLeave={handleCanvasDragLeave}
                    onDrop={handleCanvasDrop}
                    className={`flex aspect-[3/4] w-full cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-8 text-center shadow-sm transition-colors duration-150 peer-focus-visible:outline peer-focus-visible:outline-3 peer-focus-visible:outline-accent peer-focus-visible:outline-offset-2 ${
                      canvasDrag
                        ? "border-accent bg-stone"
                        : "border-inputline bg-stone/60 hover:border-accent/60"
                    }`}
                  >
                    <span className="font-display text-2xl font-medium leading-tight">
                      Upload your photo
                    </span>
                    <span
                      id="person-photo-hint"
                      className="mt-2 max-w-xs text-base text-muted"
                    >
                      Adults only, please. JPEG or PNG — seated is perfect, and a
                      clear front-facing photo works best. You can also drop it here.
                    </span>
                    <span className="mt-4 inline-block rounded-lg bg-ink px-4 py-2 font-bold text-paper">
                      Choose a photo
                    </span>
                    <span className="mt-3 text-sm text-muted">or pick a demo model</span>
                  </label>
                )}
              </div>

              <div
                className={`mx-auto mt-5 flex w-full gap-3 transition-[max-width] duration-300 ease-in-out motion-reduce:transition-none ${canvasMaxWidth}`}
              >
                <button
                  type="button"
                  onClick={() => void startTryOn()}
                  disabled={working}
                  aria-describedby="try-on-hint"
                  className="flex-1 rounded-lg bg-accent px-6 py-4 text-xl font-bold text-white shadow-sm transition-colors duration-150 hover:bg-accent-deep disabled:cursor-wait disabled:opacity-70"
                >
                  {working
                    ? "Making your preview"
                    : mode === "retailer"
                      ? "Preview this garment"
                      : "See it on me"}
                </button>
                {resultUrl && !working && (
                  <button
                    type="button"
                    onClick={() => void downloadResult()}
                    aria-label={
                      mode === "retailer"
                        ? "Download this preview"
                        : `Download this look: ${selectedGarment.name}`
                    }
                    className="shrink-0 rounded-lg border border-inputline bg-white px-4 py-4 font-bold text-ink shadow-sm transition-colors duration-150 hover:bg-stone"
                  >
                    Download look
                  </button>
                )}
              </div>
              <p
                id="try-on-hint"
                className={`mx-auto mt-2 text-base transition-[max-width] duration-300 ease-in-out motion-reduce:transition-none ${canvasMaxWidth}`}
              >
                {tryHint}
              </p>
            </div>

          </div>

          <div className="mt-10">
            <AudioStylist
              key={speechScript}
              script={speechScript}
              garmentName={mode === "retailer" ? "garment preview" : selectedGarment.name}
            />
          </div>

          <p className="mt-4 text-sm text-muted">
            Preview images in this studio are generated with AI. Consent is asked once,
            on this device, before your first live try-on.
          </p>
          {consentGiven && (
            <button
              type="button"
              onClick={handleResetConsent}
              className="mt-2 font-bold underline-offset-4 transition-colors duration-150 hover:text-accent-deep hover:underline"
            >
              Reset my consent choices
            </button>
          )}
        </section>

      {showToast && errorMessage && (
        <div
          role="alert"
          aria-live="assertive"
          className="fixed bottom-20 left-4 right-4 z-50 sm:left-auto sm:w-96"
        >
          <div className="flex items-start gap-3 rounded-xl border border-accent-deep/40 bg-white p-4 shadow-lg">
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
            <p className="flex-1 font-bold text-accent-deep">{errorMessage}</p>
            <button
              type="button"
              onClick={() => setToastDismissed(errorMessage)}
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

      <ConsentNotice
        open={consentOpen}
        onAgree={handleConsentAgree}
        onClose={() => setConsentOpen(false)}
      />
    </>
  );
}
