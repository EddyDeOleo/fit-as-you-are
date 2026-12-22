"use client";

import { useRef } from "react";
import type { MouseEvent } from "react";
import { garmentAriaLabel } from "@/lib/catalog";
import type { Garment } from "@/lib/catalog";

type SelectedGarmentProps = {
  garment: Garment;
  garments: Garment[];
  onChange: (id: string) => void;
};

/**
 * Studio step 2 in consumer mode: the garment chosen in the collection,
 * with a "Change garment" button that opens an accessible picker dialog
 * instead of an always-open thumbnail grid.
 */
export default function SelectedGarment({ garment, garments, onChange }: SelectedGarmentProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  function openPicker() {
    const dialog = dialogRef.current;
    if (!dialog || dialog.open) return;
    dialog.showModal();
    const checked = dialog.querySelector<HTMLInputElement>('input[type="radio"]:checked');
    (checked ?? dialog.querySelector<HTMLInputElement>('input[type="radio"]'))?.focus();
  }

  function closePicker() {
    dialogRef.current?.close();
  }

  // Any close path (select, X, Escape, backdrop) returns focus to the trigger.
  function handleClose() {
    triggerRef.current?.focus();
  }

  function handleDialogClick(event: MouseEvent<HTMLDialogElement>) {
    if (event.target === event.currentTarget) closePicker();
  }

  return (
    <div>
      <h3 className="font-display text-2xl font-medium">2 · Selected garment</h3>

      <div className="mt-3 flex gap-3 rounded-xl border border-soft bg-white p-3 shadow-[0_1px_3px_rgba(25,20,16,0.06)]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={garment.imageSrc}
          alt=""
          className="h-24 w-20 shrink-0 rounded bg-stone object-cover"
        />
        <div className="min-w-0">
          <p className="text-lg font-bold leading-tight">{garment.name}</p>
          <p className="text-sm text-muted">
            {garment.colourName} · {garment.fabric}
          </p>
          <ul aria-label="Fit tags" className="mt-1.5 flex flex-wrap gap-1.5">
            {garment.tags.map((tag) => (
              <li key={tag} className="rounded bg-stone px-2 py-0.5 text-xs font-bold text-ink">
                {tag}
              </li>
            ))}
          </ul>
          <p className="mt-1.5 text-sm leading-snug">{garment.fitNote}</p>
        </div>
      </div>

      <div className="mt-2.5 flex justify-end">
        <button
          ref={triggerRef}
          type="button"
          onClick={openPicker}
          aria-haspopup="dialog"
          className="rounded-lg border border-inputline bg-white px-3.5 py-2 text-sm font-bold shadow-[0_1px_3px_rgba(25,20,16,0.06)] transition-colors duration-150 hover:bg-stone"
        >
          Change garment
        </button>
      </div>

      {/* No `flex` on the dialog itself: it would override the UA rule that
          hides a closed dialog. Layout lives on the inner wrapper. */}
      <dialog
        ref={dialogRef}
        aria-labelledby="change-garment-heading"
        onClose={handleClose}
        onClick={handleDialogClick}
        className="fixed inset-0 m-auto h-fit w-[min(44rem,calc(100vw-2rem))] rounded-xl bg-paper p-0 shadow-xl backdrop:bg-ink/50"
      >
        <div className="flex max-h-[85vh] flex-col">
          <div className="flex items-center justify-between gap-4 px-5 pt-4">
            <h3 id="change-garment-heading" className="font-display text-xl font-medium">
              Choose a garment
            </h3>
            <button
              type="button"
              onClick={closePicker}
              aria-label="Close garment picker"
              className="shrink-0 rounded-md p-1.5 text-ink transition-colors duration-150 hover:bg-stone"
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

          <div className="min-h-0 overflow-y-auto px-5 pb-5 pt-3">
            <ul
              role="radiogroup"
              aria-label="Garments"
              className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5"
            >
              {garments.map((item) => {
                const selected = item.id === garment.id;
                return (
                  <li key={item.id}>
                    <label className="block cursor-pointer">
                      <input
                        type="radio"
                        name="studio-garment"
                        value={item.id}
                        checked={selected}
                        onChange={() => {
                          onChange(item.id);
                          closePicker();
                        }}
                        aria-label={garmentAriaLabel(item)}
                        className="peer sr-only"
                      />
                      <span className="block rounded-lg border border-soft bg-white p-1.5 shadow-[0_1px_3px_rgba(25,20,16,0.06)] transition-[border-color,box-shadow] duration-150 peer-checked:border-transparent peer-checked:ring-2 peer-checked:ring-accent peer-focus-visible:outline peer-focus-visible:outline-3 peer-focus-visible:outline-accent peer-focus-visible:outline-offset-2">
                        <span className="relative block">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={item.imageSrc}
                            alt=""
                            className="aspect-[3/4] w-full rounded bg-stone object-cover"
                          />
                          {selected && (
                            <span
                              aria-hidden="true"
                              className="absolute left-1 top-1 rounded bg-ink px-1.5 py-0.5 text-[11px] font-bold text-paper"
                            >
                              Selected
                            </span>
                          )}
                        </span>
                        <span className="mt-1.5 block text-sm font-bold leading-tight">
                          {item.name}
                        </span>
                        <span className="block text-sm text-muted">${item.price}</span>
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </dialog>
    </div>
  );
}
