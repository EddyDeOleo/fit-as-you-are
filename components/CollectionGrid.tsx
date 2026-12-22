"use client";

import { useMemo, useState } from "react";
import ProductCard from "./ProductCard";
import { CATEGORIES, GARMENTS } from "@/lib/catalog";
import type { Category } from "@/lib/catalog";
import { useSavedIds } from "@/lib/saved";

/**
 * The full adaptive storefront: category filter tabs, an optional saved-only
 * view (also reachable from the header heart, ?saved=1), and the 15-piece grid.
 */
export default function CollectionGrid({
  initialSavedOnly,
  initialCategory = "All",
}: {
  initialSavedOnly: boolean;
  initialCategory?: Category;
}) {
  const [category, setCategory] = useState<Category>(initialCategory);
  const [savedOnly, setSavedOnly] = useState(initialSavedOnly);
  const savedIds = useSavedIds();

  const garments = useMemo(
    () =>
      GARMENTS.filter((g) => category === "All" || g.tags.includes(category)).filter(
        (g) => !savedOnly || savedIds.includes(g.id),
      ),
    [category, savedOnly, savedIds],
  );

  const filterButton = (selected: boolean) =>
    `whitespace-nowrap rounded-full px-4 py-1.5 font-bold transition-colors duration-150 ${
      selected ? "bg-ink text-paper shadow-sm" : "text-ink hover:bg-stone hover:text-accent-deep"
    }`;

  return (
    <section aria-labelledby="collection-heading" className="pb-12 pt-8 sm:pt-10">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-2">
        <h1 id="collection-heading" className="font-display text-4xl font-medium leading-tight">
          The collection
        </h1>
        <p className="font-bold text-muted">
          <span className="tabular-nums">{garments.length}</span>
          {savedOnly ? (
            <> saved looks</>
          ) : category === "All" ? (
            <> adaptive styles</>
          ) : (
            <>
              {" "}
              of <span className="tabular-nums">{GARMENTS.length}</span> in {category}
            </>
          )}
        </p>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <nav aria-label="Collection categories">
          <ul className="flex flex-wrap gap-1">
            {CATEGORIES.map((item) => (
              <li key={item}>
                <button
                  type="button"
                  aria-pressed={category === item}
                  onClick={() => setCategory(item)}
                  className={filterButton(category === item)}
                >
                  {item}
                </button>
              </li>
            ))}
          </ul>
        </nav>
        <button
          type="button"
          aria-pressed={savedOnly}
          onClick={() => setSavedOnly((v) => !v)}
          className={`${filterButton(savedOnly)} ml-auto`}
        >
          Saved looks (<span className="tabular-nums">{savedIds.length}</span>)
        </button>
      </div>

      <ul className="mt-6 grid grid-cols-2 gap-4 sm:gap-5 lg:grid-cols-4">
        {garments.map((garment) => (
          <li key={garment.id}>
            <ProductCard garment={garment} />
          </li>
        ))}
      </ul>

      {garments.length === 0 && (
        <p className="mt-6 font-bold text-muted">
          {savedOnly && savedIds.length === 0
            ? "No saved looks yet. Tap Save on any piece and it will wait for you here."
            : savedOnly
              ? "None of your saved looks are in this category. Choose All to see them."
              : `No styles in ${category} yet. Choose All to see the full collection.`}
        </p>
      )}
    </section>
  );
}
