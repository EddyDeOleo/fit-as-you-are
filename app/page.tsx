import Link from "next/link";
import HeroShowcase from "@/components/HeroShowcase";
import HeroText from "@/components/HeroText";
import FeaturedCarousel from "@/components/FeaturedCarousel";
import { GARMENTS } from "@/lib/catalog";

export default function HomePage() {

  return (
    <main id="main-content" className="w-full flex-1">
      <section
        aria-labelledby="page-heading"
        className="flex w-full flex-col justify-center py-8 lg:max-h-[800px] lg:min-h-[calc(100dvh-76px)] lg:py-5"
      >
        <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-center gap-10 px-6 lg:flex-row lg:gap-16 lg:px-10">
          <div className="max-w-lg">
            <HeroText />
          </div>

          <div>
            <HeroShowcase />
          </div>
        </div>
      </section>

      <section
        aria-labelledby="editorial-heading"
        className="relative overflow-hidden py-16 lg:py-24"
      >
        <div className="mx-auto grid w-full max-w-7xl items-center gap-10 px-6 lg:grid-cols-[1fr_minmax(0,34rem)_1fr] lg:gap-8 lg:px-10">
          <div aria-hidden="true" className="hidden gap-6 lg:flex lg:flex-col">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/editorial/collage-1.jpg"
              alt=""
              className="aspect-[4/5] w-full rounded-2xl object-cover"
            />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/editorial/collage-3.jpg"
              alt=""
              className="aspect-[4/5] w-full rounded-2xl object-cover lg:translate-x-10"
            />
          </div>

          <div className="text-center">
            <p className="text-sm font-bold uppercase tracking-[0.22em] text-accent">
              Our mission
            </p>
            <h2
              id="editorial-heading"
              className="mt-4 font-display text-4xl font-medium leading-tight sm:text-5xl"
            >
              Made to be seen
              <em className="block italic text-accent">on you.</em>
            </h2>
            <p className="mx-auto mt-5 max-w-md text-lg leading-relaxed text-muted">
              FitAsYouAre puts adaptive clothing on real seated bodies first,
              including wheelchair users, prosthetic wearers, and low-vision
              shoppers, so you can judge the fit before you buy in our virtual
              try-on studio.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-x-6 gap-y-3">
              <Link
                href="/try-on"
                className="rounded-lg bg-accent px-6 py-3.5 text-lg font-bold text-white shadow-sm transition-colors duration-150 hover:bg-accent-deep"
              >
                Try it on <span aria-hidden="true">↗</span>
              </Link>
              <Link
                href="/collection"
                className="font-bold text-ink underline-offset-4 transition-colors duration-150 hover:text-accent-deep hover:underline"
              >
                Browse the collection <span aria-hidden="true">→</span>
              </Link>
            </div>
          </div>

          <div aria-hidden="true" className="hidden gap-6 lg:flex lg:flex-col lg:pt-20">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/editorial/collage-2.jpg"
              alt=""
              className="aspect-[4/5] w-full rounded-2xl object-cover"
            />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/editorial/collage-4.jpg"
              alt=""
              className="aspect-[4/5] w-full rounded-2xl object-cover lg:-translate-x-10"
            />
          </div>
        </div>
      </section>

      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
      <section aria-labelledby="featured-heading" className="pb-12">
        <FeaturedCarousel garments={GARMENTS} />
      </section>
      </div>
    </main>
  );
}
