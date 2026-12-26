"use client";

import { useEffect, useRef, useState } from "react";

type AccessGateProps = {
  unlocked: boolean;
  onUnlocked: () => void;
};

/**
 * Judge/testing access, as a quiet header trigger that opens a dialog.
 * Nothing sits between the hero and the studio. Live try-ons stay gated
 * server-side (httpOnly cookie from /api/access) so visitors can't spend
 * the team's Clothsy credits.
 */
export default function AccessGate({ unlocked, onUnlocked }: AccessGateProps) {
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  if (unlocked) return null;

  const handleClose = () => setOpen(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/access", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        unlocked?: boolean;
        error?: string;
      };
      if (res.ok && data.unlocked) {
        setCode("");
        setOpen(false);
        onUnlocked();
      } else {
        setError(data.error ?? "That code doesn't match. Check with the FitAsYouAre team.");
      }
    } catch {
      setError("Couldn't reach the server to check that code. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        className="inline-flex shrink-0 items-center gap-2 font-bold underline-offset-4 transition-colors duration-150 hover:text-accent-deep hover:underline"
      >
        <span aria-hidden="true" className="h-2 w-2 rounded-full bg-accent" />
        Access code
      </button>

      <dialog
        ref={dialogRef}
        aria-labelledby="access-dialog-heading"
        onCancel={handleClose}
        onClose={handleClose}
        className="m-auto w-[min(92vw,24rem)] rounded-2xl border border-soft bg-paper p-6 text-ink shadow-2xl backdrop:bg-ink/50"
      >
        <h2 id="access-dialog-heading" className="font-display text-2xl font-medium">
          Live try-on access
        </h2>
        <p className="mt-2">
          Browsing demo models is open. Judges and testers enter the access code
          once to use live try-on credits on this device for seven days.
        </p>
        <form onSubmit={handleSubmit} className="mt-4">
          <label htmlFor="access-code" className="font-bold">
            Access code
          </label>
          <div className="mt-2 flex items-stretch gap-2">
            <input
              id="access-code"
              type="text"
              autoComplete="off"
              autoFocus
              value={code}
              onChange={(e) => setCode(e.target.value)}
              aria-describedby="access-code-hint"
              className="h-12 min-w-0 flex-1 rounded-lg border border-inputline bg-white px-4 text-base transition-colors duration-150 focus:border-[#6B5E3F]"
            />
            <button
              type="submit"
              disabled={busy || code.trim() === ""}
              className="h-12 shrink-0 rounded-lg bg-accent px-4 font-bold text-white transition-colors duration-150 hover:bg-accent-deep disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busy ? "Checking" : "Use code"}
            </button>
          </div>
          <p id="access-code-hint" className="mt-2 text-sm text-muted">
            From the FitAsYouAre team (judges: see your hackathon pack)
          </p>
          {error && (
            <p role="alert" className="mt-2 font-bold text-accent-deep">
              {error}
            </p>
          )}
          <div className="mt-4 flex justify-end">
            <button
              type="button"
              onClick={handleClose}
              className="rounded-lg px-3 py-2 font-bold underline-offset-4 transition-colors duration-150 hover:bg-stone hover:underline"
            >
              Not now
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
