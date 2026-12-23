"use client";

import Link from "next/link";
import { useLocale } from "@/lib/locale";
import { heroCopy } from "@/lib/i18n";

/**
 * Home hero text block: eyebrow, stacked editorial headline, lead-in copy,
 * and CTAs. Copy is synced EN/ES via lib/i18n + the locale preference.
 */
export default function HeroText() {
  const { lang } = useLocale();
  const copy = heroCopy(lang);

  return (
    <div>
      <p className="flex items-center gap-3 text-sm font-bold uppercase tracking-[0.22em] text-accent">
        <span aria-hidden="true" className="h-px w-10 bg-accent" />
        {copy.eyebrow}
      </p>

      <h1
        id="page-heading"
        className="mt-5 font-display text-6xl font-semibold leading-[0.95] tracking-tight lg:text-7xl xl:text-[5.25rem]"
      >
        {copy.headlineLine1}
        <span className="block italic text-accent">{copy.headlineLine2}</span>
      </h1>

      <p className="mt-6 text-xl font-bold text-ink lg:text-2xl">{copy.lead}</p>
      <p className="mt-3 max-w-[40rem] text-base leading-relaxed text-muted lg:text-lg">
        {copy.paragraph}
      </p>

      <div className="mt-6 flex flex-wrap items-center gap-x-7 gap-y-3">
        <Link
          href="/try-on"
          className="rounded-lg bg-accent px-7 py-4 text-lg font-bold text-white shadow-sm transition-colors duration-150 hover:bg-accent-deep"
        >
          {copy.tryOn}{" "}
          <span aria-hidden="true">↗</span>
        </Link>
        <Link
          href="/collection"
          className="font-bold text-ink underline-offset-4 transition-colors duration-150 hover:text-accent-deep hover:underline"
        >
          {copy.shopCollection}{" "}
          <span aria-hidden="true">→</span>
        </Link>
      </div>
    </div>
  );
}
