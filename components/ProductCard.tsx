"use client";

import Link from "next/link";
import { garmentAriaLabel } from "@/lib/catalog";
import type { Garment } from "@/lib/catalog";
import { formatPrice, useLocale } from "@/lib/locale";
import { toggleSavedId, useSavedIds } from "@/lib/saved";

/**
 * One catalog card: photo, fit tags, localized price, a Save toggle (persisted in
 * localStorage), and the route into the try-on studio.
 */
export default function ProductCard({ garment }: { garment: Garment }) {
  const savedIds = useSavedIds();
  const { currency, lang } = useLocale();
  const priceLabel = formatPrice(garment.price, currency, lang);
  const saved = savedIds.includes(garment.id);
  const titleId = `garment-${garment.id}-title`;

  return (
    <article
      aria-labelledby={titleId}
      className="h-full rounded-xl border border-soft bg-white p-2 shadow-[0_1px_3px_rgba(25,20,16,0.06)]"
    >
      <div className="relative">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={garment.imageSrc}
          alt=""
          className="aspect-[3/4] w-full rounded bg-stone object-cover"
        />
        <button
          type="button"
          aria-pressed={saved}
          aria-label={
            saved
              ? `Remove ${garment.name} from saved looks`
              : `Save ${garment.name} to saved looks`
          }
          onClick={() => toggleSavedId(garment.id)}
          className={`absolute right-2 top-2 rounded-full p-2 shadow-sm transition-colors duration-150 ${
            saved ? "bg-accent text-white" : "bg-white/95 text-ink hover:text-accent-deep"
          }`}
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="h-5 w-5"
            fill={saved ? "currentColor" : "none"}
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
          </svg>
        </button>
      </div>

      <h3 id={titleId} className="mt-3 px-1 text-lg font-bold leading-tight">
        {garment.name}
      </h3>
      <p className="px-1 text-sm text-muted">
        {garment.colourName} · {garment.fabric}
      </p>
      <p className="mt-1 line-clamp-2 px-1 text-sm leading-snug text-muted">
        {garment.benefit}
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
      <p className="mt-2 px-1 text-lg font-bold">
        <span aria-label={`Price: ${priceLabel}`}>{priceLabel}</span>
      </p>

      <Link
        href={`/try-on?garment=${garment.id}`}
        aria-label={`Try it on: ${garmentAriaLabel(garment)}`}
        className="mt-3 block rounded-lg bg-accent px-4 py-2.5 text-center font-bold text-white transition-colors duration-150 hover:bg-accent-deep"
      >
        Try it on →
      </Link>
    </article>
  );
}
