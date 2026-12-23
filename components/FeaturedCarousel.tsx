"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import ProductCard from "@/components/ProductCard";
import type { Garment } from "@/lib/catalog";

/**
 * Featured pieces — a manual horizontal carousel over the full catalog.
 * No auto-rotation (better for low-vision and keyboard shoppers): the
 * arrow buttons page through the row and disable at both ends.
 */
export default function FeaturedCarousel({ garments }: { garments: Garment[] }) {
  const trackRef = useRef<HTMLUListElement>(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(true);

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    const update = () => {
      setCanPrev(el.scrollLeft > 4);
      setCanNext(el.scrollLeft < el.scrollWidth - el.clientWidth - 4);
    };
    update();
    el.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      el.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  const scrollByPage = (direction: 1 | -1) => {
    const el = trackRef.current;
    if (!el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({
      left: direction * el.clientWidth * 0.8,
      behavior: reduced ? "auto" : "smooth",
    });
  };

  const arrowClass =
    "grid h-10 w-10 shrink-0 place-items-center rounded-full border border-inputline bg-white text-ink transition-colors duration-150 hover:border-accent hover:text-accent-deep disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-inputline disabled:hover:text-ink";

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
        <h2 id="featured-heading" className="font-display text-4xl font-medium leading-tight">
          Featured pieces
        </h2>
        <div className="flex items-center gap-4">
          <Link
            href="/collection"
            className="font-bold underline-offset-4 transition-colors duration-150 hover:text-accent-deep hover:underline"
          >
            View all {garments.length} pieces
          </Link>
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Previous pieces"
              disabled={!canPrev}
              onClick={() => scrollByPage(-1)}
              className={arrowClass}
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="m12 19-7-7 7-7" />
                <path d="M19 12H5" />
              </svg>
            </button>
            <button
              type="button"
              aria-label="Next pieces"
              disabled={!canNext}
              onClick={() => scrollByPage(1)}
              className={arrowClass}
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M5 12h14" />
                <path d="m12 5 7 7-7 7" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      <ul
        ref={trackRef}
        className="mt-6 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 sm:gap-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {garments.map((garment) => (
          <li
            key={garment.id}
            className="w-[72%] shrink-0 snap-start sm:w-[46%] lg:w-[31%] xl:w-[23.5%]"
          >
            <ProductCard garment={garment} />
          </li>
        ))}
      </ul>
    </>
  );
}
