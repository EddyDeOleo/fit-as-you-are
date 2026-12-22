import Link from "next/link";
import HeroShowcase from "@/components/HeroShowcase";
import HowItWorks from "@/components/HowItWorks";
import ProductCard from "@/components/ProductCard";
import { GARMENTS } from "@/lib/catalog";

const FEATURED_IDS = [
  "rust-linen-shirt",
  "navy-blazer",
  "terracotta-wrap-dress",
  "charcoal-zip-jacket",
];

export default function HomePage() {
  const featured = FEATURED_IDS.map(
    (id) => GARMENTS.find((g) => g.id === id) ?? GARMENTS[0],
  );

  return (
    <main id="main-content" className="mx-auto w-full max-w-7xl flex-1 px-4 sm:px-6 lg:px-8">
      <section aria-labelledby="page-heading" className="pb-12 pt-8 sm:pt-10">
        <div className="grid items-center gap-10 lg:grid-cols-2">
          <div>
            <h1
              id="page-heading"
              className="font-display text-5xl font-medium leading-[1.05] tracking-tight sm:text-6xl"
            >
              See it on you, <span className="text-accent-deep">as you are</span>
            </h1>
            <p className="mt-4 max-w-[36rem] text-xl leading-relaxed text-muted">
              Adaptive clothing shown on real, seated posture — with every colour,
              pairing, and fit described out loud for blind and low-vision shoppers.
            </p>
            <ul className="mt-5 flex flex-wrap gap-x-6 gap-y-2 font-bold">
              {["Seated fit in plain words", "Audio described, with text", "Keyboard first"].map(
                (item) => (
                  <li key={item} className="flex items-center gap-2">
                    <span aria-hidden="true" className="h-2 w-2 rounded-full bg-accent" />
                    {item}
                  </li>
                ),
              )}
            </ul>
            <div className="mt-6 flex flex-wrap items-center gap-5">
              <Link
                href="/collection"
                className="rounded-lg bg-accent px-6 py-3.5 text-lg font-bold text-white shadow-sm transition-colors duration-150 hover:bg-accent-deep"
              >
                Shop the collection
              </Link>
              <a
                href="#how-it-works"
                className="font-bold underline-offset-4 transition-colors duration-150 hover:text-accent-deep hover:underline"
              >
                How it works
              </a>
            </div>
          </div>

          <HeroShowcase />
        </div>
      </section>

      <section aria-labelledby="featured-heading" className="pb-12">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-2">
          <h2 id="featured-heading" className="font-display text-4xl font-medium leading-tight">
            Featured pieces
          </h2>
          <Link
            href="/collection"
            className="font-bold underline-offset-4 transition-colors duration-150 hover:text-accent-deep hover:underline"
          >
            View all {GARMENTS.length} pieces
          </Link>
        </div>
        <ul className="mt-6 grid grid-cols-2 gap-4 sm:gap-5 lg:grid-cols-4">
          {featured.map((garment) => (
            <li key={garment.id}>
              <ProductCard garment={garment} />
            </li>
          ))}
        </ul>
      </section>

      <HowItWorks />
    </main>
  );
}
