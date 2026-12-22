"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import AudioStylist from "./AudioStylist";
import BeforeAfter from "./BeforeAfter";
import ConsentNotice from "./ConsentNotice";
import Header from "./Header";
import Logo from "./Logo";
import PersonPicker from "./PersonPicker";
import ProductCatalog from "./ProductCatalog";
import RetailerGarment from "./RetailerGarment";
import SelectedGarment from "./SelectedGarment";
import { DEMO_MODELS, GARMENTS, garmentSpeechScript } from "@/lib/catalog";
import type { Category } from "@/lib/catalog";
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

export default function Studio() {
  const [mode, setMode] = useState<Mode>("consumer");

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

  const [unlocked, setUnlocked] = useState(false);

  const [personSource, setPersonSource] = useState<PersonSource>("demo");
  const [demoId, setDemoId] = useState(DEMO_MODELS[0].id);
  const [personFile, setPersonFile] = useState<File | null>(null);
  const [personPreview, setPersonPreview] = useState<string | null>(null);

  const [garmentId, setGarmentId] = useState(GARMENTS[0].id);
  const [category, setCategory] = useState<Category>("All");
  const [retailerFile, setRetailerFile] = useState<File | null>(null);
  const [retailerTitle, setRetailerTitle] = useState("");
  const [retailerPreview, setRetailerPreview] = useState<string | null>(null);

  const [phase, setPhase] = useState<Phase>("idle");
  const [announcement, setAnnouncement] = useState(
    "Preview loaded: the demo model wearing the Rust Linen Shirt, generated with AI. Drag the comparison slider, or press Listen for the full description.",
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  // Preloaded default result (real Clothsy try-on of the demo model) so judges
  // can compare and listen immediately, before any access code or credits.
  const [resultUrl, setResultUrl] = useState<string | null>("/demo/hero-after.jpg");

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
  const filteredGarments = useMemo(
    () => GARMENTS.filter((g) => category === "All" || g.tags.includes(category)),
    [category],
  );

  function handleCategoryChange(next: Category) {
    setCategory(next);
    document.getElementById("collection")?.scrollIntoView({ block: "start" });
  }

  function handleTryGarment(id: string) {
    const garment = GARMENTS.find((g) => g.id === id);
    setGarmentId(id);
    resetAttempt();
    if (garment) {
      setAnnouncement(
        `${garment.name} is loaded in the studio. Choose your person, then press See it on me.`,
      );
    }
    requestAnimationFrame(() => {
      document.getElementById("preview-heading")?.focus({ preventScroll: true });
      document.getElementById("studio")?.scrollIntoView({ block: "start" });
    });
  }

  function handlePairing(id: string) {
    const garment = GARMENTS.find((g) => g.id === id);
    setGarmentId(id);
    resetAttempt();
    if (garment) {
      setAnnouncement(
        `${garment.name} selected as a style pairing. Press Listen for its description, or choose a garment to try it on.`,
      );
    }
    requestAnimationFrame(() => {
      document.getElementById("preview-heading")?.focus({ preventScroll: true });
      document.getElementById("studio")?.scrollIntoView({ block: "start" });
    });
  }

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

  // Access gate: probe the httpOnly cookie set by /api/access.
  useEffect(() => {
    let cancelled = false;
    fetch("/api/access")
      .then((res) => res.json())
      .then((data: { unlocked?: boolean }) => {
        if (!cancelled && data.unlocked) setUnlocked(true);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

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
    if (mode === "consumer" && selectedGarment.kind === "footwear") {
      return "Footwear is a style pairing, not a try-on garment. Choose a garment from the collection to preview it.";
    }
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
    <div id="top" className="min-h-screen bg-paper text-ink">
      <Header
        mode={mode}
        onModeChange={(next) => {
          setMode(next);
          resetAttempt();
        }}
        unlocked={unlocked}
        onUnlocked={() => {
          setUnlocked(true);
          setAnnouncement("Access code accepted. Live try-on is ready when you are.");
        }}
        category={category}
        onCategoryChange={handleCategoryChange}
        showCategories={mode === "consumer"}
      />

      <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <section aria-labelledby="page-heading" className="pb-12 pt-8 sm:pt-10">
          <div className="grid items-center gap-10 lg:grid-cols-2">
            <div>
              <h1
                id="page-heading"
                className="font-display text-5xl font-medium leading-[1.05] tracking-tight sm:text-6xl"
              >
                See it on you, <span className="text-accent-deep">as you are</span>
              </h1>
              <p className="mt-4 max-w-[36rem] text-xl leading-relaxed text-muted">
                Adaptive clothing shown on real, seated posture — with every colour,
                pairing, and fit described out loud for blind and low-vision shoppers.
              </p>
              <ul className="mt-5 flex flex-wrap gap-x-6 gap-y-2 font-bold">
                {["Seated fit in plain words", "Audio described, with text", "Keyboard first"].map(
                  (item) => (
                    <li key={item} className="flex items-center gap-2">
                      <span aria-hidden="true" className="h-2 w-2 rounded-full bg-accent" />
                      {item}
                    </li>
                  ),
                )}
              </ul>
              <div className="mt-6 flex flex-wrap items-center gap-5">
                <a
                  href={mode === "consumer" ? "#collection" : "#studio"}
                  className="rounded-lg bg-accent px-6 py-3.5 text-lg font-bold text-white shadow-sm transition-colors duration-150 hover:bg-accent-deep"
                >
                  {mode === "consumer" ? "Shop the collection" : "Open the try-on studio"}
                </a>
                <a
                  href="#how-it-works"
                  className="font-bold underline-offset-4 transition-colors duration-150 hover:text-accent-deep hover:underline"
                >
                  How it works
                </a>
              </div>
            </div>

            <div className="relative mx-auto w-full max-w-[22rem] lg:max-w-[24rem]">
              <BeforeAfter
                autoPlay
                showHint={false}
                showBadge={false}
                beforeSrc={DEMO_MODELS[0].imageSrc}
                beforeAlt="Demo model in a manual wheelchair wearing a grey t-shirt and navy sweatpants"
                afterSrc="/demo/hero-after.jpg"
                afterAlt="AI-generated preview of the same demo model wearing the Rust Linen Shirt"
              />
              {/* Locked showcase thumbnail: always the Rust Linen Shirt in hero-after.jpg,
                  intentionally independent of the catalog/studio selection below. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/garments/rust-linen-shirt.jpg"
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-6 left-6 aspect-[3/4] w-28 rounded-xl border-4 border-paper bg-stone object-cover shadow-md sm:w-36"
              />
            </div>
          </div>
        </section>

        {mode === "consumer" && (
          <ProductCatalog
            garments={filteredGarments}
            totalCount={GARMENTS.length}
            category={category}
            selectedId={garmentId}
            onTry={handleTryGarment}
            onPairing={handlePairing}
          />
        )}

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
                  garments={filteredGarments.filter((g) => g.kind === "garment")}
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
                    <span className="absolute bottom-3 right-3 rounded-md bg-accent px-3 py-1.5 text-sm font-bold text-white">
                      Generated with AI
                    </span>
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
        </section>

        <section id="how-it-works" aria-labelledby="how-heading" className="scroll-mt-44 border-t border-soft py-10">
          <h2 id="how-heading" className="max-w-2xl font-display text-4xl font-medium leading-tight">
            From photo to preview, in your own posture
          </h2>
          <ol className="mt-8 border-t border-soft">
            {[
              {
                title: "Start seated, as you are",
                text: "Use a demo model or your own front-facing photo. Seated, with a prosthetic, with limited mobility — your real posture is the starting point, never a problem to correct.",
              },
              {
                title: "Choose by description",
                text: "Garments state colour, fabric, occasion, and seated fit in plain words you can tab through, hear, or read at large sizes — no tiny product tags.",
              },
              {
                title: "Compare, then listen",
                text: "Slide between before and after with mouse, touch, or arrow keys. Press Listen and the Audio Stylist describes the colour, pairing, occasion, and fit out loud.",
              },
            ].map((step, i) => (
              <li key={step.title} className="grid gap-1 border-b border-soft py-5 sm:grid-cols-[3.5rem_1fr_1.6fr] sm:gap-6">
                <span aria-hidden="true" className="font-display text-3xl font-medium leading-none">
                  {i + 1}
                </span>
                <h3 className="text-xl font-bold">{step.title}</h3>
                <p className="text-muted">{step.text}</p>
              </li>
            ))}
          </ol>
        </section>
      </main>

      <footer className="on-dark mt-4 bg-ink py-10 text-paper">
        <div className="mx-auto flex max-w-7xl flex-wrap items-start gap-x-10 gap-y-6 px-4 sm:px-6 lg:px-8">
          <div>
            <Logo tone="dark" />
            <p className="mt-3 max-w-md">
              Every try-on result is labelled “Generated with AI”. Photos are processed
              by Clothsy AI only after adult consent, which you give once on this device.
            </p>
          </div>
          {consentGiven && (
            <button
              type="button"
              onClick={handleResetConsent}
              className="rounded-lg border border-paper/50 px-4 py-2.5 font-bold transition-colors duration-150 hover:bg-paper hover:text-ink"
            >
              Reset my consent choices
            </button>
          )}
          <p className="ml-auto font-bold">HackTheFashion Global’26 · Fashion for Everyone</p>
        </div>
      </footer>

      <ConsentNotice
        open={consentOpen}
        onAgree={handleConsentAgree}
        onClose={() => setConsentOpen(false)}
      />
    </div>
  );
}
