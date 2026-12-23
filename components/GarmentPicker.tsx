"use client";

import { useEffect, useRef } from "react";
import type { MouseEvent } from "react";
import { SLOT_LABELS, garmentAriaLabel } from "@/lib/catalog";
import type { Garment, GarmentSlot } from "@/lib/catalog";
import { formatPrice, useLocale } from "@/lib/locale";

export type PickerTarget = GarmentSlot | "any";

type GarmentPickerProps = {
  /** null = closed; a slot = single-slot picking; "any" = outfit mode. */
  target: PickerTarget | null;
  garments: Garment[];
  selectedIds: { top: string | null; bottom: string | null; full: string | null };
  onPick: (slot: GarmentSlot, id: string) => void;
  onRemove: (slot: GarmentSlot) => void;
  onClose: () => void;
};

const GROUP_DEFS: { slot: GarmentSlot; plural: string }[] = [
  { slot: "top", plural: "Tops" },
  { slot: "bottom", plural: "Bottoms" },
  { slot: "full", plural: "Dresses" },
];

/**
 * Outfit garment picker (native dialog). In "any" mode the shopper can set a
 * top and a bottom (or a dress) in one visit; picking a dress clears the
 * other slots via the parent's slot logic. In single-slot mode, picking
 * applies and closes. Used from the sidebar step 2 and the outfit panel.
 */
export default function GarmentPicker({
  target,
  garments,
  selectedIds,
  onPick,
  onRemove,
  onClose,
}: GarmentPickerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { currency, lang } = useLocale();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (target && !dialog.open) {
      dialog.showModal();
      const group =
        target === "any"
          ? null
          : dialog.querySelector(`[data-slot-group="${target}"]`);
      const checked = (group ?? dialog).querySelector<HTMLInputElement>(
        'input[type="radio"]:checked',
      );
      (checked ?? dialog.querySelector<HTMLInputElement>('input[type="radio"]'))?.focus();
    }
    if (!target && dialog.open) dialog.close();
  }, [target]);

  function handleDialogClick(event: MouseEvent<HTMLDialogElement>) {
    if (event.target === event.currentTarget) onClose();
  }

  function handlePick(slot: GarmentSlot, id: string) {
    onPick(slot, id);
    if (target !== "any") onClose();
  }

  const heading =
    target === "any"
      ? "Choose your outfit"
      : target === "top"
        ? "Choose a top"
        : target === "bottom"
          ? "Choose a bottom"
          : "Choose a dress";
  const groups =
    target === "any" ? GROUP_DEFS : GROUP_DEFS.filter((g) => g.slot === target);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="garment-picker-heading"
      onClose={onClose}
      onClick={handleDialogClick}
      className="fixed inset-0 m-auto h-fit w-[min(44rem,calc(100vw-2rem))] rounded-xl bg-paper p-0 shadow-xl backdrop:bg-ink/50"
    >
      <div className="flex max-h-[85vh] flex-col">
        <div className="flex items-center justify-between gap-4 px-5 pt-4">
          <h3 id="garment-picker-heading" className="font-display text-xl font-medium">
            {heading}
          </h3>
          <button
            type="button"
            onClick={onClose}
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

        <div className="min-h-0 space-y-6 overflow-y-auto px-5 pb-5 pt-3">
          {groups.map((group) => (
            <div key={group.slot} data-slot-group={group.slot}>
              {target === "any" && (
                <h4 className="mb-2 text-sm font-bold uppercase tracking-wider text-muted">
                  {group.plural}
                </h4>
              )}
              <ul
                role="radiogroup"
                aria-label={target === "any" ? group.plural : heading}
                className="grid grid-cols-3 gap-3 sm:grid-cols-4"
              >
                {target === "any" && (
                  <li>
                    <label className="block cursor-pointer">
                      <input
                        type="radio"
                        name={`picker-${group.slot}`}
                        value=""
                        checked={!selectedIds[group.slot]}
                        onChange={() => onRemove(group.slot)}
                        aria-label={`No ${SLOT_LABELS[group.slot].toLowerCase()} selected`}
                        className="peer sr-only"
                      />
                      <span className="flex aspect-[3/4] items-center justify-center rounded-lg border border-dashed border-inputline bg-stone/50 p-1.5 text-center text-sm font-bold text-muted shadow-[0_1px_3px_rgba(25,20,16,0.06)] transition-[border-color,box-shadow] duration-150 peer-checked:border-transparent peer-checked:ring-2 peer-checked:ring-accent peer-focus-visible:outline peer-focus-visible:outline-3 peer-focus-visible:outline-accent peer-focus-visible:outline-offset-2">
                        None
                      </span>
                    </label>
                  </li>
                )}
                {garments
                  .filter((item) => item.slot === group.slot)
                  .map((item) => {
                    const selected = selectedIds[group.slot] === item.id;
                    return (
                      <li key={item.id}>
                        <label className="block cursor-pointer">
                          <input
                            type="radio"
                            name={`picker-${group.slot}`}
                            value={item.id}
                            checked={selected}
                            onChange={() => handlePick(group.slot, item.id)}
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
                            <span className="block text-sm text-muted">
                              {formatPrice(item.price, currency, lang)}
                            </span>
                          </span>
                        </label>
                      </li>
                    );
                  })}
              </ul>
            </div>
          ))}
        </div>

        {target === "any" && (
          <div className="flex justify-end border-t border-soft px-5 py-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-ink px-4 py-2 font-bold text-paper shadow-sm transition-colors duration-150 hover:bg-accent-deep"
            >
              Done
            </button>
          </div>
        )}
      </div>
    </dialog>
  );
}
