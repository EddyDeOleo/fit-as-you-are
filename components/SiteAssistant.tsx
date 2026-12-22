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
 * Site-wide assistant: floating circular button (bottom-left, Alt+C) opening
 * a left-side chat drawer. Applies only allowlisted agent actions:
 * accessibility settings, navigation to known routes, garment deep-links.
 */
export default function SiteAssistant() {
  const router = useRouter();
  const pathname = usePathname() ?? "/";
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([GREETING]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const micSupported = useSyncExternalStore(
    () => () => {},
    () => getRecognitionCtor() !== null,
    () => false,
  );

  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<RecognitionLike | null>(null);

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
          [{ transform: "translateX(-100%)" }, { transform: "translateX(0)" }],
          { duration: 250, easing: "ease-out" },
        );
      }
      inputRef.current?.focus();
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  // Alt + C toggles the drawer from anywhere.
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (
        event.altKey &&
        !event.ctrlKey &&
        !event.metaKey &&
        event.key.toLowerCase() === "c"
      ) {
        event.preventDefault();
        setOpen((prev) => !prev);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, loading, open]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  function closeDialog() {
    setOpen(false);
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
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-hidden={open || undefined}
        tabIndex={open ? -1 : undefined}
        aria-label="Open FitAsYouAre Assistant"
        className={`fixed bottom-4 left-4 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-ink text-paper shadow-lg transition-[opacity,background-color] duration-150 hover:bg-accent-deep ${
          open ? "pointer-events-none opacity-0" : ""
        }`}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-7 w-7" fill="currentColor">
          <path d="M11 3l1.6 5.1L18 9.7l-5.4 1.6L11 16.4l-1.6-5.1L4 9.7l5.4-1.6L11 3z" />
          <circle cx="17.8" cy="17.2" r="1.7" />
          <circle cx="6.2" cy="18.4" r="1.2" />
        </svg>
      </button>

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
        className="fixed inset-y-0 left-0 m-0 h-full max-h-none w-[min(100vw,400px)] border-r border-soft bg-paper p-0 text-ink shadow-2xl backdrop:bg-ink/50 [&:not([open])]:hidden"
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
        </div>

        {messages.length <= 1 && (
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

        <form onSubmit={handleSubmit} className="flex gap-2 border-t border-soft p-4">
          <label htmlFor="assistant-input" className="sr-only">
            Message the FitAsYouAre Assistant
          </label>
          <input
            ref={inputRef}
            id="assistant-input"
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask me anything…"
            aria-busy={loading}
            autoComplete="off"
            className="min-w-0 flex-1 rounded-lg border border-inputline bg-white px-3 py-2.5"
          />
          {micSupported && (
            <button
              type="button"
              onClick={startListening}
              aria-pressed={listening}
              aria-label="Talk to the assistant"
              className={`shrink-0 rounded-lg border px-3 py-2.5 font-bold transition-colors duration-150 ${
                listening
                  ? "border-accent bg-accent text-white"
                  : "border-inputline bg-white text-ink hover:bg-stone"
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
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="shrink-0 rounded-lg bg-ink px-4 py-2.5 font-bold text-paper transition-colors duration-150 hover:bg-accent-deep disabled:cursor-not-allowed disabled:opacity-60"
          >
            Send
          </button>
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
      </dialog>
    </>
  );
}
