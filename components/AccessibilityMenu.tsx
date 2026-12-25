"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  A11Y_SETTINGS_EVENT,
  DEFAULT_A11Y_SETTINGS,
  applySettingsToDocument,
  loadStoredSettings,
  mergeSettings,
  storeSettings,
} from "@/lib/a11y";
import type { A11yKey, A11ySettings } from "@/lib/a11y";

const SETTING_META: Array<{ key: A11yKey; label: string; description: string }> = [
  { key: "seizureSafe", label: "Seizure Safe", description: "Calms animation and movement" },
  { key: "vision", label: "Vision Impairment", description: "Larger text, underlined links" },
  { key: "dyslexia", label: "Dyslexia Friendly", description: "Wider letter spacing and line height" },
  { key: "adhd", label: "ADHD / Cognitive Focus", description: "More breathing room, less clutter" },
  { key: "motor", label: "Motor Impairment", description: "Bigger buttons and links (44px)" },
  { key: "colorBlindness", label: "Color Blindness", description: "Underlined links, cues beyond colour" },
  { key: "readAloud", label: "Read Aloud", description: "Tap any paragraph or heading to hear it" },
  {
    key: "audioStylist",
    label: "Audio Stylist",
    description: "Show spoken outfit & fit descriptions in the studio",
  },
];

function subscribeSettings(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(A11Y_SETTINGS_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(A11Y_SETTINGS_EVENT, onChange);
  };
}

/**
 * Header accessibility menu: manual switches only (the conversational
 * assistant lives in the floating chat drawer). Settings persist in
 * localStorage and apply as classes on <html> (see app/globals.css).
 */
export default function AccessibilityMenu() {
  const [open, setOpen] = useState(false);
  const settings = useSyncExternalStore(
    subscribeSettings,
    loadStoredSettings,
    () => DEFAULT_A11Y_SETTINGS,
  );

  const dialogRef = useRef<HTMLDialogElement>(null);

  // Reflect settings onto <html> classes (CSS hooks live in globals.css).
  useEffect(() => {
    applySettingsToDocument(settings);
  }, [settings]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  // Read-aloud: when enabled, tapping/clicking a paragraph or heading speaks it.
  useEffect(() => {
    if (!settings.readAloud) return;
    function speakOnTap(event: MouseEvent) {
      const target = event.target as HTMLElement | null;
      if (!target?.closest) return;
      if (target.closest('button, a, input, select, textarea, [role="switch"], dialog')) return;
      const el = target.closest("p, h1, h2, h3, h4, li");
      const text = el?.textContent?.trim().replace(/\s+/g, " ").slice(0, 400);
      if (!text) return;
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(new SpeechSynthesisUtterance(text));
    }
    document.addEventListener("click", speakOnTap);
    return () => {
      document.removeEventListener("click", speakOnTap);
      window.speechSynthesis?.cancel();
    };
  }, [settings.readAloud]);

  function closeDialog() {
    setOpen(false);
  }

  function toggleSetting(key: A11yKey) {
    const patch: Partial<A11ySettings> = { [key]: !settings[key] };
    storeSettings(mergeSettings(settings, patch));
  }

  function resetAll() {
    storeSettings({ ...DEFAULT_A11Y_SETTINGS });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        className="inline-flex items-center gap-2 rounded-full border border-soft bg-white px-3 py-1.5 font-bold text-ink shadow-sm transition-colors duration-150 hover:border-accent/60 hover:text-accent-deep"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
          <path d="M12 2a2 2 0 1 1 0 4 2 2 0 0 1 0-4zm7 5H5a1 1 0 0 0 0 2h5v4l-2 8a1 1 0 0 0 2 .5L12 14l2 7.5a1 1 0 0 0 2-.5L14 13V9h5a1 1 0 1 0 0-2z" />
        </svg>
        Accessibility
      </button>

      <dialog
        ref={dialogRef}
        aria-labelledby="a11y-heading"
        onCancel={closeDialog}
        onClose={closeDialog}
        className="m-auto max-h-[88vh] w-[min(92vw,28rem)] overflow-y-auto rounded-2xl border border-soft bg-paper p-5 text-ink shadow-2xl backdrop:bg-ink/50"
      >
        <div className="flex items-start justify-between gap-4">
          <h2 id="a11y-heading" className="font-display text-2xl font-medium">
            Accessibility
          </h2>
          <button
            type="button"
            onClick={closeDialog}
            aria-label="Close accessibility menu"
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

        <p className="mt-2 text-base text-muted">
          These settings apply across the whole store and are saved on this device.
          For help finding things, use the assistant button in the bottom-left corner.
        </p>

        <ul className="mt-4 space-y-2">
          {SETTING_META.map((item) => {
            const on = settings[item.key];
            return (
              <li
                key={item.key}
                className="flex items-center gap-3 rounded-xl border border-soft bg-white p-3 shadow-sm"
              >
                <span className="min-w-0 flex-1">
                  <span className="block font-bold leading-tight">{item.label}</span>
                  <span className="block text-sm text-muted">{item.description}</span>
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={on}
                  aria-label={item.label}
                  onClick={() => toggleSetting(item.key)}
                  className={`relative h-8 w-14 shrink-0 rounded-full transition-colors duration-150 ${
                    on ? "bg-accent" : "bg-stone-deep"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all duration-150 ${
                      on ? "left-7" : "left-1"
                    }`}
                  />
                </button>
              </li>
            );
          })}
        </ul>

        <div className="mt-5 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={resetAll}
            className="rounded-lg border border-inputline bg-white px-4 py-2.5 font-bold text-ink transition-colors duration-150 hover:bg-stone"
          >
            Reset to Default
          </button>
          <button
            type="button"
            onClick={closeDialog}
            className="rounded-lg bg-ink px-4 py-2.5 font-bold text-paper transition-colors duration-150 hover:bg-accent-deep"
          >
            Done
          </button>
        </div>
      </dialog>
    </>
  );
}
