"use client";

import { garmentAriaLabel } from "@/lib/catalog";
import type { Category, Garment } from "@/lib/catalog";

type ProductCatalogProps = {
  garments: Garment[];
  totalCount: number;
  category: Category;
  selectedId: string;
  onTry: (id: string) => void;
  onPairing: (id: string) => void;
};

/**
 * Storefront collection grid. Every card carries its fit tags and a
 * "Try it on" action that loads the garment into the studio below.
 */
export default function ProductCatalog({
  garments,
  totalCount,
  category,
  selectedId,
  onTry,
  onPairing,
}: ProductCatalogProps) {
  return (
    <section id="collection" aria-labelledby="collection-heading" className="scroll-mt-44 pb-12">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-2">
        <h2 id="collection-heading" className="font-display text-4xl font-medium leading-tight">
          The collection
        </h2>
        <p className="font-bold text-muted">
          <span className="tabular-nums">{garments.length}</span>
          {category === "All" ? (
            <> adaptive styles</>
          ) : (
            <>
              {" "}
              of <span className="tabular-nums">{totalCount}</span> in {category}
            </>
          )}
        </p>
      </div>

      <ul className="mt-6 grid grid-cols-2 gap-4 sm:gap-5 lg:grid-cols-4">
        {garments.map((garment) => {
          const selected = garment.id === selectedId;
          const titleId = `garment-${garment.id}-title`;
          return (
            <li key={garment.id}>
              <article
                aria-labelledby={titleId}
                className={`h-full rounded-xl border bg-white p-2 shadow-[0_1px_3px_rgba(25,20,16,0.06)] transition-[border-color,box-shadow] duration-150 ${
                  selected ? "border-transparent ring-2 ring-accent" : "border-soft"
                }`}
              >
                <div className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={garment.imageSrc}
                    alt=""
                    className="aspect-[3/4] w-full rounded bg-stone object-cover"
                  />
                  {selected && (
                    <span
                      aria-hidden="true"
                      className="absolute left-2 top-2 rounded bg-ink px-2 py-1 text-xs font-bold text-paper"
                    >
                      Selected
                    </span>
                  )}
                </div>

                <h3 id={titleId} className="mt-3 px-1 text-lg font-bold leading-tight">
                  {garment.name}
                </h3>
                <p className="px-1 text-sm text-muted">
                  {garment.colourName} · {garment.fabric}
                </p>
                <ul aria-label="Fit tags" className="mt-2 flex flex-wrap gap-1.5 px-1">
                  {garment.tags.map((tag) => (
                    <li
                      key={tag}
                      className="rounded bg-stone px-2 py-0.5 text-xs font-bold text-ink"
                    >
                      {tag}
                    </li>
                  ))}
                </ul>

                {garment.kind === "footwear" ? (
                  <button
                    type="button"
                    onClick={() => onPairing(garment.id)}
                    aria-label={`Style pairing: ${garmentAriaLabel(garment)}`}
                    className="mt-3 w-full rounded-lg border border-inputline bg-white px-4 py-2.5 font-bold text-ink transition-colors duration-150 hover:bg-stone"
                  >
                    Style pairing
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onTry(garment.id)}
                    aria-label={`Try it on: ${garmentAriaLabel(garment)}`}
                    className="mt-3 w-full rounded-lg bg-ink px-4 py-2.5 font-bold text-paper transition-colors duration-150 hover:bg-accent-deep"
                  >
                    Try it on
                  </button>
                )}
              </article>
            </li>
          );
        })}
      </ul>

      {garments.length === 0 && (
        <p className="mt-6 font-bold text-muted">
          No styles in {category} yet. Choose All to see the full collection.
        </p>
      )}
    </section>
  );
}
