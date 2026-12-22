"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import AudioStylist from "./AudioStylist";
import { useAccess } from "./AccessProvider";
import BeforeAfter from "./BeforeAfter";
import ConsentNotice from "./ConsentNotice";
import PersonPicker from "./PersonPicker";
import RetailerGarment from "./RetailerGarment";
import SelectedGarment from "./SelectedGarment";
import { DEMO_MODELS, GARMENTS, garmentSpeechScript } from "@/lib/catalog";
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

  const [personSource, setPersonSource] = useState<PersonSource>("demo");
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
  const [announcement, setAnnouncement] = useState(() =>
    initialGarment.id === GARMENTS[0].id
      ? "Preview loaded: the demo model wearing the Rust Linen Shirt, generated with AI. Drag the comparison slider, or press Listen for the full description."
      : `${initialGarment.name} is loaded in the studio. Choose your person, then press See it on me.`,
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  // Preloaded default result (real Clothsy try-on of the demo model) so judges
  // can compare and listen immediately, before any access code or credits.
  const [resultUrl, setResultUrl] = useState<string | null>(
    initialGarment.id === GARMENTS[0].id ? "/demo/hero-after.jpg" : null,
  );

  const requestIdRef = useRef<string | null>(null);
  const attemptRef = useRef(0);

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

  function handlePersonFile(file: File | null) {
    if (personPreviewRef.current) URL.revokeObjectURL(personPreviewRef.current);
    const url = file ? URL.createObjectURL(file) : null;
    personPreviewRef.current = url;
    setPersonPreview(url);
    setPersonFile(file);
    resetAttempt();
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

      const res = await fetch("/api/tryon", { method: "POST", body: form });
      const created = (await res.json().catch(() => ({}))) as {
        id?: string;
        error?: string;
      };
      if (isStale()) return;
      if (!res.ok || !created.id) {
        throw new Error(created.error ?? "We couldn't start that preview. Please try again.");
      }

      setAnnouncement(
        "Making your preview. This usually takes 20–30 seconds. We'll let you know when it's ready.",
      );

      const deadline = Date.now() + 150_000;
      while (Date.now() < deadline) {
        await sleep(3000);
        if (isStale()) return;
        const pollRes = await fetch(`/api/tryon?id=${encodeURIComponent(created.id)}`);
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
      const message =
        error instanceof Error ? error.message : "We couldn't make that preview. Please try again.";
      setPhase("error");
      setErrorMessage(message);
      setAnnouncement("");
    }
  }

  const working = phase === "working";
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

          <div className="grid gap-10 lg:grid-cols-[380px_minmax(0,1fr)] lg:items-start">
            <div className="order-1 space-y-10 lg:col-start-1">
              <PersonPicker
                variant={mode}
                source={personSource}
                onSourceChange={(next) => {
                  setPersonSource(next);
                  resetAttempt();
                }}
                demoId={demoId}
                onDemoChange={(id) => {
                  setDemoId(id);
                  resetAttempt();
                }}
                file={personFile}
                onFileChange={handlePersonFile}
                previewUrl={personPreview}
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
                  }}
                />
              )}
            </div>

            <div className="order-2 lg:col-start-2 lg:sticky lg:top-24 lg:self-start">
              <h3
                id="preview-heading"
                tabIndex={-1}
                className="font-display text-2xl font-medium focus:outline-none"
              >
                3 · Your preview
              </h3>

              <p aria-live="polite" aria-atomic="true" className="mt-3 font-bold">
                {announcement}
              </p>
              {errorMessage && phase === "error" && (
                <p role="alert" className="mt-2 rounded-xl border border-accent-deep/40 bg-stone/70 px-4 py-3 font-bold text-accent-deep">
                  {errorMessage}
                </p>
              )}

              <div className="mx-auto mt-4 w-full max-w-xl">
                {resultUrl ? (
                  <BeforeAfter
                    beforeSrc={beforeSrc}
                    beforeAlt={beforeAlt}
                    afterSrc={resultUrl}
                    afterAlt={afterAlt}
                  />
                ) : (
                  <div className="relative aspect-[3/4] w-full overflow-hidden rounded-xl border border-soft bg-stone shadow-sm">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={beforeSrc} alt={beforeAlt} className="absolute inset-0 h-full w-full object-cover object-top" />
                    <span className="absolute bottom-3 left-3 rounded-md bg-paper/95 px-3 py-1.5 font-bold shadow-sm">
                      {working ? "Making your preview" : "Your preview will appear here"}
                    </span>
                    {/* AI labelling lives in the footer and the caption below the studio */}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => void startTryOn()}
                disabled={working}
                aria-describedby="try-on-hint"
                className="mx-auto mt-5 block w-full max-w-xl rounded-lg bg-accent px-6 py-4 text-xl font-bold text-white shadow-sm transition-colors duration-150 hover:bg-accent-deep disabled:cursor-wait disabled:opacity-70"
              >
                {working
                  ? "Making your preview"
                  : mode === "retailer"
                    ? "Preview this garment"
                    : "See it on me"}
              </button>
              <p id="try-on-hint" className="mx-auto mt-2 max-w-xl text-base">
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

      <ConsentNotice
        open={consentOpen}
        onAgree={handleConsentAgree}
        onClose={() => setConsentOpen(false)}
      />
    </>
  );
}
