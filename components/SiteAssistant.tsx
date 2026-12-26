"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { FormEvent } from "react";
import {
  DEFAULT_A11Y_SETTINGS,
  loadStoredSettings,
  mergeSettings,
  sanitizeSettings,
  storeSettings,
} from "@/lib/a11y";
import { CATEGORIES, GARMENTS } from "@/lib/catalog";
import {
  COLORIMETRY_EVENT,
  profileById,
  recommendPiecesFor,
} from "@/lib/colorimetry";
import type {
  ColourMatchDetail,
  ColourMatchSource,
  ColourProfile,
  StylePresentation,
} from "@/lib/colorimetry";

type ChatMessage = { role: "user" | "assistant"; text: string };

type AgentResponse = {
  reply?: string;
  a11y?: { settings?: unknown; reset?: boolean };
  navigate?: string | null;
  openGarmentId?: string | null;
  filterCategory?: string | null;
};

const ALLOWED_ROUTES = ["/", "/collection", "/try-on", "/retailers"] as const;

const CHIPS = [
  "Show me seated-fit dresses",
  "Make text larger & pause motion",
  "How does Try-On work?",
] as const;

/** Slightly imperfect editorial pebble shapes for the colour swatches. */
const ORGANIC_SHAPES = [
  "rounded-[56%_44%_52%_48%/47%_54%_46%_53%]",
  "rounded-[48%_52%_45%_55%/54%_46%_55%_45%]",
  "rounded-[53%_47%_58%_42%/49%_56%_44%_51%]",
  "rounded-[45%_55%_49%_51%/52%_44%_56%_48%]",
] as const;

const GREETING: ChatMessage = {
  role: "assistant",
  text: "Hi! I can adjust accessibility settings, take you to a page, or open a garment in the try-on studio. What would you like?",
};

type RecognitionLike = {
  lang: string;
  interimResults: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};
type RecognitionCtor = new () => RecognitionLike;

function getRecognitionCtor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: RecognitionCtor;
    webkitSpeechRecognition?: RecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/**
 * Site-wide assistant: floating circular button anchored bottom-right
 * (Alt+C) opening a chat panel above it, so it never covers the studio's
 * left controls rail. Applies only allowlisted agent actions:
 * accessibility settings, navigation to known routes, garment deep-links.
 * The studio signals a colourimetry match through COLORIMETRY_EVENT,
 * which pulses the launcher dot and surfaces the match card in the chat.
 */
export default function SiteAssistant() {
  const router = useRouter();
  const pathname = usePathname() ?? "/";
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([GREETING]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [colourMatch, setColourMatch] = useState<{
    profile: ColourProfile;
    source: ColourMatchSource;
    id: number;
    toneHex: string | null;
    toneLabel: string | null;
    presentation: StylePresentation;
  } | null>(null);
  const [matchUnseen, setMatchUnseen] = useState(false);
  const [teaserDismissedFor, setTeaserDismissedFor] = useState<number | null>(null);
  const [cardIn, setCardIn] = useState(false);
  const micSupported = useSyncExternalStore(
    () => () => {},
    () => getRecognitionCtor() !== null,
    () => false,
  );

  const dialogRef = useRef<HTMLDialogElement>(null);
  const launcherRef = useRef<HTMLButtonElement>(null);
  const wasOpenRef = useRef(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<RecognitionLike | null>(null);

  /** Replay the match card's fade + upward slide from its hidden pose. */
  function animateCardIn() {
    setCardIn(false);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => setCardIn(true));
    });
  }

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      const reduceMotion =
        window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
        document.documentElement.classList.contains("a11y-seizure-safe");
      if (!reduceMotion) {
        dialog.animate(
          [
            { transform: "translateY(10px)", opacity: "0" },
            { transform: "translateY(0)", opacity: "1" },
          ],
          { duration: 250, easing: "ease-out" },
        );
      }
      inputRef.current?.focus();
    }
    if (!open && dialog.open) dialog.close();
    if (wasOpenRef.current && !open) {
      launcherRef.current?.focus({ preventScroll: true });
    }
    wasOpenRef.current = open;
  }, [open]);

  // Alt + C toggles the panel from anywhere.
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (
        event.altKey &&
        !event.ctrlKey &&
        !event.metaKey &&
        event.key.toLowerCase() === "c"
      ) {
        event.preventDefault();
        const next = !wasOpenRef.current;
        setOpen(next);
        if (next) {
          setMatchUnseen(false);
          animateCardIn();
        }
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // The studio announces a colourimetry match after a photo upload or a
  // generated preview; pulse the dot and offer the teaser pill until seen.
  useEffect(() => {
    function onColourMatch(event: Event) {
      const detail = (event as CustomEvent<ColourMatchDetail>).detail;
      const profile = detail ? (detail.profile ?? profileById(detail.profileId)) : null;
      if (!profile) return;
      setColourMatch({
        profile,
        source: detail.source,
        id: Date.now(),
        toneHex: detail.toneHex ?? null,
        toneLabel: detail.toneLabel ?? null,
        presentation: detail.presentation ?? "ambiguous",
      });
      setMatchUnseen(true);
      setTeaserDismissedFor(null);
      animateCardIn();
    }
    window.addEventListener(COLORIMETRY_EVENT, onColourMatch);
    return () => window.removeEventListener(COLORIMETRY_EVENT, onColourMatch);
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, loading, open, colourMatch]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  function closeDialog() {
    setOpen(false);
  }

  function openAssistant() {
    setOpen(true);
    setMatchUnseen(false);
    animateCardIn();
  }

  /** Load a recommended piece into the studio, closing the chat first. */
  function tryGarment(garmentId: string) {
    closeDialog();
    router.push(`/try-on?garment=${encodeURIComponent(garmentId)}`);
  }

  async function sendMessage(raw: string) {
    const text = raw.trim();
    if (!text || loading) return;
    setMessages((prev) => [...prev, { role: "user", text }]);
    setInput("");
    setLoading(true);
    try {
      const res = await fetch("/api/a11y-agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          currentSettings: loadStoredSettings(),
          currentRoute: pathname,
        }),
        signal: AbortSignal.timeout(25_000),
      });
      const data = (await res.json().catch(() => ({}))) as AgentResponse;
      if (!res.ok) throw new Error("Assistant request failed");

      if (data.a11y?.reset === true) {
        storeSettings({ ...DEFAULT_A11Y_SETTINGS });
      } else if (data.a11y?.settings) {
        storeSettings(
          mergeSettings(loadStoredSettings(), sanitizeSettings(data.a11y.settings)),
        );
      }

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text:
            typeof data.reply === "string" && data.reply.trim()
              ? data.reply.trim()
              : "Done.",
        },
      ]);

      const garmentId =
        typeof data.openGarmentId === "string" &&
        GARMENTS.some((g) => g.id === data.openGarmentId)
          ? data.openGarmentId
          : null;
      const route =
        typeof data.navigate === "string" &&
        (ALLOWED_ROUTES as readonly string[]).includes(data.navigate)
          ? data.navigate
          : null;
      if (garmentId) {
        closeDialog();
        router.push(`/try-on?garment=${encodeURIComponent(garmentId)}`);
      } else if (route) {
        closeDialog();
        const category =
          route === "/collection" &&
          typeof data.filterCategory === "string" &&
          (CATEGORIES as readonly string[]).includes(data.filterCategory)
            ? data.filterCategory
            : null;
        router.push(
          category ? `/collection?category=${encodeURIComponent(category)}` : route,
        );
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: "We couldn't reach the assistant right now. Please try again in a moment.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    void sendMessage(input);
  }

  function startListening() {
    const Ctor = getRecognitionCtor();
    if (!Ctor || loading) return;
    try {
      const recognition = new Ctor();
      recognitionRef.current = recognition;
      recognition.lang = "en-US";
      recognition.interimResults = false;
      recognition.onresult = (event) => {
        const transcript = event.results[0]?.[0]?.transcript ?? "";
        setListening(false);
        if (transcript.trim()) void sendMessage(transcript);
      };
      recognition.onerror = () => setListening(false);
      recognition.onend = () => setListening(false);
      setListening(true);
      recognition.start();
    } catch {
      setListening(false);
    }
  }

  return (
    <>
      {!open && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-3">
          {colourMatch && teaserDismissedFor !== colourMatch.id && (
            <div className="flex items-center gap-1.5 rounded-full border border-[#E5E0D8] bg-white py-1.5 pl-3.5 pr-1.5 shadow-[0_10px_28px_rgba(26,24,23,0.16)]">
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-black/10"
                style={{
                  backgroundColor:
                    colourMatch.toneHex ?? colourMatch.profile.best[0]?.hex,
                }}
              />
              <button
                type="button"
                onClick={openAssistant}
                className="whitespace-nowrap text-sm font-bold text-ink transition-colors duration-150 hover:text-[#6B5E3F]"
              >
                Color match ready · View picks
              </button>
              <button
                type="button"
                onClick={() => setTeaserDismissedFor(colourMatch.id)}
                aria-label="Dismiss color match teaser"
                className="rounded-full p-1 text-muted transition-colors duration-150 hover:bg-stone hover:text-ink"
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
          )}
          <button
            ref={launcherRef}
            type="button"
            onClick={openAssistant}
            aria-haspopup="dialog"
            aria-expanded={open}
            aria-label="Open FitAsYouAre Assistant"
            className="relative flex h-14 w-14 shrink-0 cursor-pointer items-center justify-center rounded-full border border-black/10 bg-[#F8F7F1] shadow-[0_10px_28px_rgba(26,24,23,0.18)] transition-all duration-200 hover:scale-105 hover:shadow-[0_14px_34px_rgba(26,24,23,0.24)]"
          >
            {/*
              The PNG's own background is warm off-white (#F8F7F1 sampled at
              its edges), not pure white — so the button matches that exact
              hex and the image blends normally (no mix-blend-multiply,
              which over white rendered the PNG's rectangle as a visible
              square). Transparent corners now show the identical colour.
            */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/faya-favicon.png"
              alt=""
              aria-hidden="true"
              className="h-9 w-9 object-contain"
              draggable={false}
            />
            <span
              aria-hidden="true"
              style={
                colourMatch?.toneHex
                  ? { backgroundColor: colourMatch.toneHex }
                  : undefined
              }
              className={`absolute right-0.5 top-0.5 h-3 w-3 rounded-full bg-[#6B5E3F] ring-2 ring-white ${
                matchUnseen ? "motion-safe:animate-pulse" : ""
              }`}
            />
          </button>
        </div>
      )}

      <dialog
        ref={dialogRef}
        aria-labelledby="assistant-heading"
        onCancel={closeDialog}
        onClose={closeDialog}
        onClick={(event) => {
          // Clicks outside the panel (on the backdrop) close the drawer.
          const dialog = dialogRef.current;
          if (!dialog) return;
          const rect = dialog.getBoundingClientRect();
          const outside =
            event.clientX < rect.left ||
            event.clientX > rect.right ||
            event.clientY < rect.top ||
            event.clientY > rect.bottom;
          if (outside) closeDialog();
        }}
        className="fixed bottom-24 right-6 left-auto top-auto m-0 h-[min(44rem,calc(100dvh_-_9rem))] w-[min(24rem,calc(100vw_-_3rem))] overflow-hidden rounded-3xl border border-soft bg-paper p-0 text-ink shadow-2xl backdrop:bg-ink/40 [&:not([open])]:hidden"
      >
        <div className="flex h-full flex-col">
        <div className="flex items-center justify-between border-b border-soft px-5 py-4">
          <h2 id="assistant-heading" className="font-display text-2xl font-medium">
            FitAsYouAre Assistant
          </h2>
          <button
            type="button"
            onClick={closeDialog}
            aria-label="Close assistant"
            className="rounded-md p-1 text-ink transition-colors duration-150 hover:bg-stone"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="h-6 w-6"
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

        <div
          ref={scrollRef}
          aria-live="polite"
          aria-label="Conversation"
          className="min-h-0 flex-1 space-y-3 overflow-y-auto px-5 py-4"
        >
          {messages.map((msg, i) => (
            <div
              key={i}
              className={
                msg.role === "user"
                  ? "ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-ink px-4 py-2.5 text-paper"
                  : "mr-auto max-w-[85%] rounded-2xl rounded-bl-md bg-stone px-4 py-2.5"
              }
            >
              <p>{msg.text}</p>
            </div>
          ))}
          {loading && (
            <div
              role="status"
              className="mr-auto max-w-[85%] rounded-2xl rounded-bl-md bg-stone px-4 py-2.5 font-bold text-muted"
            >
              Thinking…
            </div>
          )}
          {colourMatch && (
            <section
              key={colourMatch.id}
              aria-labelledby="colour-match-title"
              className={`rounded-2xl border border-[#E5E0D8] bg-white p-4 shadow-sm transition-all duration-300 ease-out ${
                cardIn ? "translate-y-0 opacity-100" : "translate-y-2 opacity-0"
              }`}
            >
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#6B5E3F]">
                Colorimetry Match
              </p>
              <h3
                id="colour-match-title"
                className="mt-1.5 font-display text-2xl font-medium leading-tight text-ink"
              >
                {colourMatch.profile.title}
              </h3>
              <p className="mt-1 text-sm leading-snug text-muted">
                {colourMatch.profile.undertoneNote}
              </p>

              {colourMatch.toneHex && (
                <div className="mt-3 flex items-center gap-2.5">
                  <span className="text-sm font-semibold text-[#1A1817]">
                    Your tone:
                  </span>
                  <span
                    role="img"
                    aria-label={`Your skin tone${colourMatch.toneLabel ? `, ${colourMatch.toneLabel}` : ""} ${colourMatch.toneHex}`}
                    title={colourMatch.toneHex}
                    className={`h-6 w-7 shrink-0 ${ORGANIC_SHAPES[0]} ring-1 ring-black/10`}
                    style={{ backgroundColor: colourMatch.toneHex }}
                  />
                  <span className="text-sm text-muted">
                    {colourMatch.toneLabel ? `${colourMatch.toneLabel} · ` : ""}
                    {colourMatch.toneHex}
                  </span>
                </div>
              )}

              <div className="mt-4">
                <p className="text-sm font-bold text-ink">Best on you</p>
                <div className="mt-2 flex flex-wrap gap-x-3.5 gap-y-2">
                  {colourMatch.profile.best.map((swatch, index) => (
                    <span
                      key={swatch.name}
                      className="flex flex-col items-center gap-1"
                    >
                      <span
                        role="img"
                        aria-label={swatch.name}
                        title={swatch.name}
                        className={`h-5 w-5 ${ORGANIC_SHAPES[index % ORGANIC_SHAPES.length]} ring-1 ring-black/10`}
                        style={{ backgroundColor: swatch.hex }}
                      />
                      <span className="whitespace-nowrap text-[11px] leading-none text-muted">
                        {swatch.name}
                      </span>
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-3.5">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="text-xs font-bold text-muted">
                    Less flattering
                  </span>
                  {colourMatch.profile.avoid.map((swatch, index) => (
                    <span
                      key={swatch.name}
                      className="inline-flex items-center gap-1.5"
                    >
                      <span
                        role="img"
                        aria-label={swatch.name}
                        title={swatch.name}
                        className={`h-4 w-4 ${ORGANIC_SHAPES[index % ORGANIC_SHAPES.length]} opacity-60 ring-1 ring-black/10`}
                        style={{ backgroundColor: swatch.hex }}
                      />
                      <span className="text-[11px] text-muted">{swatch.name}</span>
                    </span>
                  ))}
                </div>
                <p className="mt-1.5 text-xs leading-snug text-muted">
                  {colourMatch.profile.avoidNote}
                </p>
              </div>

              <p className="mt-4 text-sm font-bold text-ink">
                Recommended pieces
              </p>
              <ul className="mt-2 space-y-2.5">
                {recommendPiecesFor(colourMatch.profile, colourMatch.presentation).map(
                  (piece) => {
                  const garment = GARMENTS.find((g) => g.id === piece.garmentId);
                  if (!garment) return null;
                  return (
                    <li
                      key={piece.garmentId}
                      className="flex items-center gap-3 rounded-xl border border-[#E5E0D8] bg-[#F4F1EA] p-2.5"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={garment.imageSrc}
                        alt=""
                        className="h-16 w-12 shrink-0 rounded-lg object-cover"
                        draggable={false}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold leading-tight text-ink">
                          {garment.name}
                        </p>
                        <p className="mt-0.5 text-xs leading-snug text-muted">
                          {piece.reason}
                        </p>
                        <p className="mt-1 text-xs font-bold text-[#6B5E3F]">
                          {garment.colourName} · ${garment.price}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => tryGarment(garment.id)}
                        aria-label={`Try on the ${garment.name}`}
                        className="shrink-0 rounded-full bg-[#6B5E3F] px-3 py-2 text-xs font-bold text-white transition-colors duration-150 hover:bg-[#544A31]"
                      >
                        Try it on →
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </div>

        {/* Starter prompts only on a completely fresh chat: once a
            colorimetry card exists or the conversation has started, the
            panel opens cleanly onto the card with no clipped buttons. */}
        {messages.length <= 1 && !colourMatch && (
          <div className="flex flex-wrap gap-2 px-5 pb-3">
            {CHIPS.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => void sendMessage(chip)}
                disabled={loading}
                className="rounded-full border border-inputline bg-white px-3 py-1.5 text-sm font-bold text-ink transition-colors duration-150 hover:border-accent/60 hover:text-accent-deep disabled:cursor-not-allowed disabled:opacity-60"
              >
                {chip}
              </button>
            ))}
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="mx-4 mb-3 mt-3 rounded-2xl border border-black/10 bg-white p-3 shadow-sm transition-colors focus-within:border-[#6B5E3F]"
        >
          <label htmlFor="assistant-input" className="sr-only">
            Message the FitAsYouAre Assistant
          </label>
          <textarea
            ref={inputRef}
            id="assistant-input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                e.currentTarget.form?.requestSubmit();
              }
            }}
            placeholder="Message..."
            rows={2}
            aria-busy={loading}
            className="w-full resize-none border-0 bg-transparent text-base outline-none ring-0 [outline:none]! placeholder:text-[#8C857B] focus:border-0 focus:outline-none focus:ring-0"
          />
          <div className="flex items-center justify-between pt-2">
            <div className="flex items-center gap-1">
              {micSupported && (
                <button
                  type="button"
                  onClick={startListening}
                  aria-pressed={listening}
                  aria-label="Talk to the assistant"
                  className={`rounded-full p-2 transition-colors duration-150 hover:text-[#1A1817] ${
                    listening ? "text-[#6B5E3F]" : "text-[#8C857B]"
                  }`}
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
                    <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
                    <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                    <line x1="12" y1="19" x2="12" y2="22" />
                  </svg>
                </button>
              )}
            </div>
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Send message"
              className={`grid h-9 w-9 place-items-center rounded-full transition-colors duration-150 disabled:cursor-not-allowed ${
                input.trim() && !loading
                  ? "bg-[#6B5E3F] text-white hover:bg-[#544A31]"
                  : "bg-[#E5E0D8] text-[#8C857B]"
              }`}
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="h-[18px] w-[18px]"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M12 19V5" />
                <path d="m5 12 7-7 7 7" />
              </svg>
            </button>
          </div>
        </form>
        {listening && (
          <p role="status" className="px-5 pb-3 font-bold text-accent-deep">
            Listening… speak now
          </p>
        )}
        <p className="px-5 pb-4 text-sm text-muted">
          Tip: press Alt + C anytime to open or close me.
        </p>
        </div>

        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-expanded={open}
          aria-label="Close FitAsYouAre Assistant"
          className="fixed bottom-6 right-6 z-50 flex h-14 w-14 cursor-pointer items-center justify-center rounded-full border border-black/10 bg-white shadow-[0_10px_28px_rgba(26,24,23,0.18)] transition-all duration-200 hover:scale-105 hover:shadow-[0_14px_34px_rgba(26,24,23,0.24)]"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="h-6 w-6"
            fill="none"
            stroke="#1A1817"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        </button>
      </dialog>
    </>
  );
}
