"use client";

import { useEffect, useRef } from "react";

type ConsentNoticeProps = {
  open: boolean;
  onAgree: () => void;
  onClose: () => void;
};

/**
 * Once-only adult consent, as a modal shown only when a shopper first
 * starts a live try-on — it never pushes the studio down the page.
 * Agreeing stores a flag in localStorage ("faya.consent.v1"), so this
 * appears once per device, not on every try-on. Resettable in Preferences.
 * A native <dialog> gives focus trapping and Esc handling for free.
 */
export default function ConsentNotice({ open, onAgree, onClose }: ConsentNoticeProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="consent-heading"
      onCancel={onClose}
      onClose={onClose}
      className="m-auto w-[min(92vw,27rem)] rounded-2xl border border-soft bg-paper p-6 text-ink shadow-2xl backdrop:bg-ink/50"
    >
      <h2 id="consent-heading" className="font-display text-2xl font-medium">
        Quick consent, once
      </h2>
      <p className="mt-2">
        FitAsYouAre is for adults (18+). Your photo and the garment photo are
        processed by our virtual try-on service to generate your preview, and every result is
        labelled <strong>“Generated with AI”</strong>.
      </p>
      <p className="mt-2 text-base text-muted">
        We’ll remember this choice on this device. Reset it any time in Preferences.
      </p>
      <div className="mt-5 flex flex-wrap gap-3">
        <button
          type="button"
          autoFocus
          onClick={onAgree}
          className="rounded-lg bg-ink px-5 py-2.5 font-bold text-paper transition-colors duration-150 hover:bg-accent-deep"
        >
          I understand and agree
        </button>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-inputline bg-white px-5 py-2.5 font-bold transition-colors duration-150 hover:bg-stone"
        >
          Not now
        </button>
      </div>
    </dialog>
  );
}
