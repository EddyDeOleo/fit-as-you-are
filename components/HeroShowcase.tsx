"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import BeforeAfter from "./BeforeAfter";
import { DEMO_MODELS } from "@/lib/catalog";

type Slide = {
  id: string;
  name: string;
  beforeSrc: string;
  beforeAlt: string;
  afterSrc: string;
  afterAlt: string;
  garmentSrc: string;
  garmentName: string;
};

const SLIDES: Slide[] = [
  {
    id: DEMO_MODELS[0].id,
    name: "Wheelchair model",
    beforeSrc: DEMO_MODELS[0].imageSrc,
    beforeAlt: "Demo model in a manual wheelchair wearing a grey t-shirt and navy sweatpants",
    afterSrc: "/demo/hero-after.jpg",
    afterAlt: "AI-generated preview of the same demo model wearing the Rust Linen Shirt",
    garmentSrc: "/garments/rust-linen-shirt.jpg",
    garmentName: "Rust Linen Shirt",
  },
  {
    id: DEMO_MODELS[1].id,
    name: "Bench model",
    beforeSrc: DEMO_MODELS[1].imageSrc,
    beforeAlt: "Demo model seated on a wooden bench wearing a grey t-shirt and navy trousers",
    afterSrc: "/demo/hero-after-2.jpg",
    afterAlt: "AI-generated preview of the same demo model wearing the Olive Tiered Dress",
    garmentSrc: "/garments/olive-tiered-dress.jpg",
    garmentName: "Olive Tiered Dress",
  },
  {
    id: DEMO_MODELS[2].id,
    name: "Model with a prosthetic leg",
    beforeSrc: DEMO_MODELS[2].imageSrc,
    beforeAlt:
      "Demo model with a prosthetic left leg seated on a stool wearing a grey t-shirt and navy shorts",
    afterSrc: "/demo/hero-after-3.jpg",
    afterAlt: "AI-generated preview of the same demo model wearing the Navy Blazer",
    garmentSrc: "/garments/navy-blazer.jpg",
    garmentName: "Navy Blazer",
  },
];

/** Per slide: 2.5s sweep + 1.2s hold at the revealed result, then cross-fade. */
const SLIDE_MS = 3700;
const FADE_MS = 600;

function subscribeReducedMotion(onChange: () => void) {
  const query = window.matchMedia("(prefers-reduced-motion: reduce)");
  query.addEventListener("change", onChange);
  // Seizure-safe accessibility setting also counts as reduced motion.
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class"],
  });
  return () => {
    query.removeEventListener("change", onChange);
    observer.disconnect();
  };
}

function prefersReducedMotion(): boolean {
  return (
    window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
    document.documentElement.classList.contains("a11y-seizure-safe")
  );
}

type LeavingSlide = { slide: Slide; hasAfter: boolean; key: number };

/**
 * Locked automatic hero showcase: each demo model sweeps once from before
 * to its featured garment result (~2.5s), holds briefly, then cross-fades
 * to the next model in an infinite loop. The floating thumbnail card
 * cross-fades in sync with the active slide's garment. Pauses on hover,
 * focus, or drag; under prefers-reduced-motion it rests static at 50% on
 * the first model.
 */
export default function HeroShowcase() {
  const [index, setIndex] = useState(0);
  const [activation, setActivation] = useState(0);
  const [leaving, setLeaving] = useState<LeavingSlide | null>(null);
  const [thumbLeaving, setThumbLeaving] = useState<{ src: string; key: number } | null>(
    null,
  );
  const [afterReady, setAfterReady] = useState<boolean[]>(() =>
    SLIDES.map((_, i) => i === 0),
  );
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [manual, setManual] = useState(false);
  const leavingImgRef = useRef<HTMLDivElement>(null);
  const thumbLeavingRef = useRef<HTMLImageElement>(null);

  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    prefersReducedMotion,
    () => false,
  );

  // Slides 2–3 fall back to the before photo if a generated result is ever
  // missing, so the frame never shows a broken image.
  useEffect(() => {
    let cancelled = false;
    SLIDES.forEach((slide, i) => {
      if (i === 0) return;
      const probe = new Image();
      probe.onload = () => {
        if (!cancelled) {
          setAfterReady((prev) => prev.map((ready, j) => (j === i ? true : ready)));
        }
      };
      probe.src = slide.afterSrc;
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const cycling = !reducedMotion && !hovered && !focused && !manual;

  useEffect(() => {
    if (!cycling) return;
    const timer = setTimeout(() => {
      setLeaving({ slide: SLIDES[index], hasAfter: afterReady[index], key: activation });
      setThumbLeaving({ src: SLIDES[index].garmentSrc, key: activation });
      setIndex((i) => (i + 1) % SLIDES.length);
      setActivation((a) => a + 1);
    }, SLIDE_MS);
    return () => clearTimeout(timer);
  }, [cycling, index, activation, afterReady]);

  // Cross-fade the outgoing result out over the incoming sweep, then remove it.
  useEffect(() => {
    if (!leaving) return;
    leavingImgRef.current?.animate(
      [{ opacity: 1 }, { opacity: 0 }],
      { duration: FADE_MS, easing: "ease-out", fill: "forwards" },
    );
    const timer = setTimeout(() => setLeaving(null), FADE_MS + 50);
    return () => clearTimeout(timer);
  }, [leaving]);

  // The outgoing garment thumbnail fades out in sync with the slide cross-fade.
  useEffect(() => {
    if (!thumbLeaving) return;
    thumbLeavingRef.current?.animate(
      [{ opacity: 1 }, { opacity: 0 }],
      { duration: FADE_MS, easing: "ease-out", fill: "forwards" },
    );
    const timer = setTimeout(() => setThumbLeaving(null), FADE_MS + 50);
    return () => clearTimeout(timer);
  }, [thumbLeaving]);

  const slide = SLIDES[index];
  const hasAfter = afterReady[index];

  return (
    <div className="w-full max-w-full sm:w-fit">
      <div
        className="relative aspect-[4/5] w-full max-w-full overflow-hidden rounded-2xl sm:h-[520px] sm:w-auto lg:h-[calc(100dvh-140px)] lg:max-h-[650px]"
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onFocus={() => setFocused(true)}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node)) {
            setFocused(false);
          }
        }}
        onPointerDownCapture={() => setManual(true)}
      >
        <BeforeAfter
          key={`${slide.id}-${activation}`}
          sweep
          showHint={false}
          frameClassName="h-full"
          beforeSrc={slide.beforeSrc}
          beforeAlt={slide.beforeAlt}
          afterSrc={hasAfter ? slide.afterSrc : slide.beforeSrc}
          afterAlt={hasAfter ? slide.afterAlt : slide.beforeAlt}
        />

        {leaving && (
          <div
            key={leaving.key}
            ref={leavingImgRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-10"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={leaving.hasAfter ? leaving.slide.afterSrc : leaving.slide.beforeSrc} alt="" className="absolute inset-0 h-full w-full object-cover object-center" draggable={false} />
          </div>
        )}

        {/* Floating garment thumbnail: cross-fades with the active slide's
            garment, kept above the divider (z-30) and handle. Independent
            of catalog selection. */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-4 left-4 z-30 aspect-[3/4] w-28 overflow-hidden rounded-xl border-4 border-paper bg-stone shadow-md sm:w-36"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            key={slide.garmentSrc}
            src={slide.garmentSrc}
            alt=""
            className="absolute inset-0 h-full w-full object-cover"
          />
          {thumbLeaving && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={thumbLeaving.key}
              ref={thumbLeavingRef}
              src={thumbLeaving.src}
              alt=""
              className="absolute inset-0 h-full w-full object-cover"
            />
          )}
        </div>
      </div>

      <p aria-live="polite" className="sr-only">
        {`Showing the ${slide.name.toLowerCase()} wearing the ${slide.garmentName}: demo model ${index + 1} of ${SLIDES.length}`}
      </p>

      <div aria-hidden="true" className="mt-3 flex justify-center gap-1.5">
        {SLIDES.map((item, i) => (
          <span
            key={item.id}
            className={`h-1.5 w-1.5 rounded-full transition-colors duration-300 ${
              i === index ? "bg-accent" : "bg-ink/25"
            }`}
          />
        ))}
      </div>
    </div>
  );
}
