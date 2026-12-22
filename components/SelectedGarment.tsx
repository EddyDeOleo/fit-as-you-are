"use client";

import { garmentAriaLabel } from "@/lib/catalog";
import type { Garment } from "@/lib/catalog";

type SelectedGarmentProps = {
  garment: Garment;
  garments: Garment[];
  onChange: (id: string) => void;
};

/**
 * Studio step 2 in consumer mode: the garment chosen in the collection,
 * with a compact thumbnail strip to change it without leaving the studio.
 */
export default function SelectedGarment({ garment, garments, onChange }: SelectedGarmentProps) {
  const selectedInFilter = garments.some((g) => g.id === garment.id);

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
          {garment.kind === "footwear" && (
            <p className="mt-1.5 text-sm font-bold text-accent-deep">
              Style pairing — footwear is not sent to virtual try-on. Choose a garment
              below to preview it.
            </p>
          )}
        </div>
      </div>

      <p id="change-garment-label" className="mt-4 font-bold">
        Change garment
      </p>
      <ul
        role="radiogroup"
        aria-labelledby="change-garment-label"
        className="mt-2 grid grid-cols-4 gap-2"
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
                  onChange={() => onChange(item.id)}
                  aria-label={garmentAriaLabel(item)}
                  className="peer sr-only"
                />
                <span className="block rounded-lg border border-soft bg-white p-1 shadow-[0_1px_3px_rgba(25,20,16,0.06)] transition-[border-color,box-shadow] duration-150 peer-checked:border-transparent peer-checked:ring-2 peer-checked:ring-accent peer-focus-visible:outline peer-focus-visible:outline-3 peer-focus-visible:outline-accent peer-focus-visible:outline-offset-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.imageSrc}
                    alt=""
                    className="aspect-[3/4] w-full rounded-sm bg-stone object-cover"
                  />
                  <span className="sr-only">{item.name}</span>
                </span>
              </label>
            </li>
          );
        })}
      </ul>

      {!selectedInFilter && (
        <p className="mt-2 text-sm text-muted">
          {garment.name} is selected, but it is outside the current header filter.
          Press Try it on on its card, or choose another garment above.
        </p>
      )}
    </div>
  );
}
