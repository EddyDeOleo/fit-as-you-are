"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

type BeforeAfterProps = {
  beforeSrc: string;
  beforeAlt: string;
  afterSrc: string;
  afterAlt: string;
  /** Slowly glide 25%↔75% until hover, focus, or manual interaction pauses it */
  autoPlay?: boolean;
  /** Show the "drag or use arrow keys" hint under the slider */
  showHint?: boolean;
  /** One-shot sweep from 15% to 85% over ~2.5s (hero showcase choreography) */
  sweep?: boolean;
  /** Sweep duration in ms (default 2500 for the hero; the studio reveal
   *  passes ~700ms so a fresh result sweeps in quickly). */
  sweepMs?: number;
  /** Lock the split (0 = all After, 100 = all Before); hides the slider and
   *  divider so a segmented control can drive the view without dragging. */
  lockedSplit?: number;
  /** Extra sizing classes for the frame (e.g. a height cap for the hero). */
  frameClassName?: string;
  /** Image fit inside the frame: "cover" fills and crops (hero showcase);
   *  "contain" letterboxes the whole photo on a warm-neutral background so
   *  nothing is cropped (studio preview). */
  fit?: "cover" | "contain";
};

const AUTOPLAY_PERIOD_MS = 7000;
const SWEEP_MS = 2500;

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

export default function BeforeAfter({
  beforeSrc,
  beforeAlt,
  afterSrc,
  afterAlt,
  autoPlay = false,
  showHint = true,
  sweep = false,
  sweepMs = SWEEP_MS,
  lockedSplit,
  frameClassName,
  fit = "cover",
}: BeforeAfterProps) {
  const [split, setSplit] = useState(sweep ? 15 : autoPlay ? 25 : 55);
  // A Before src that fails to load (e.g. a legacy dead blob: URL from an
  // old saved entry) falls back to the After image instead of ever showing
  // a broken-image icon with its alt text.
  const [brokenBeforeSrc, setBrokenBeforeSrc] = useState<string | null>(null);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);
  const phaseRef = useRef(-Math.PI / 2); // sin(phase) = -1 → starts at 25%
  const sweepMsRef = useRef(0);

  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    prefersReducedMotion,
    () => false,
  );

  const animating =
    (autoPlay || sweep) &&
    lockedSplit === undefined &&
    !reducedMotion &&
    !hovered &&
    !focused &&
    !userPaused;

  useEffect(() => {
    if (!animating) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = now - last;
      last = now;
      if (sweep) {
        sweepMsRef.current = Math.min(sweepMs, sweepMsRef.current + dt);
        const p = sweepMsRef.current / sweepMs;
        const ease = (q: number) => (q < 0.5 ? 2 * q * q : 1 - Math.pow(-2 * q + 2, 2) / 2);
        // 15% → 85% reveals the result, then settles back to a balanced 50%
        // so the rested frame still shows the transformation half-and-half.
        setSplit(p < 0.7 ? 15 + 70 * ease(p / 0.7) : 85 - 35 * ease((p - 0.7) / 0.3));
        if (p >= 1) return; // sweep complete: rest at 50%
      } else {
        phaseRef.current += (dt * 2 * Math.PI) / AUTOPLAY_PERIOD_MS;
        setSplit(50 + 25 * Math.sin(phaseRef.current));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [animating, sweep, sweepMs]);

  const beforeBroken = brokenBeforeSrc === beforeSrc;

  // Reduced motion: rest at 50% until the user takes manual control.
  const displayedSplit =
    lockedSplit ?? (reducedMotion && !userPaused ? 50 : split);

  const pauseForUser = useCallback(() => setUserPaused(true), []);

  function updateFromPointer(clientX: number) {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setSplit(Math.min(100, Math.max(0, Math.round(pct))));
  }

  return (
    <div className="h-full">
      <div
        ref={containerRef}
        className={`relative aspect-[3/4] w-full touch-none select-none overflow-hidden rounded-xl border border-soft ${fit === "contain" ? "bg-[#F4F1EA]" : "bg-stone"} shadow-sm focus-within:outline focus-within:outline-3 focus-within:outline-accent focus-within:outline-offset-4${frameClassName ? ` ${frameClassName}` : ""}`}
        onPointerEnter={() => setHovered(true)}
        onPointerLeave={() => setHovered(false)}
        onPointerDown={(e) => {
          if (e.target instanceof HTMLInputElement) return;
          pauseForUser();
          draggingRef.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          updateFromPointer(e.clientX);
        }}
        onPointerMove={(e) => {
          if (draggingRef.current) updateFromPointer(e.clientX);
        }}
        onPointerUp={() => {
          draggingRef.current = false;
        }}
        onPointerCancel={() => {
          draggingRef.current = false;
        }}
      >
        {/* After (bottom layer, revealed to the right of the split) */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={afterSrc} alt={afterAlt} className={`absolute inset-0 h-full w-full ${fit === "contain" ? "object-contain" : "object-cover object-center"}`} draggable={false} />
        {/* Before (clipped) */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={beforeBroken ? afterSrc : beforeSrc}
          alt={beforeBroken ? afterAlt : beforeAlt}
          onError={() => {
            if (!beforeBroken) setBrokenBeforeSrc(beforeSrc);
          }}
          className={`absolute inset-0 h-full w-full ${fit === "contain" ? "object-contain" : "object-cover object-center"}`}
          style={{ clipPath: `inset(0 ${100 - displayedSplit}% 0 0)` }}
          draggable={false}
        />

        {displayedSplit > 2 && (
          <span className="pointer-events-none absolute left-3 top-3 z-20 rounded-full bg-white px-3 py-1 text-sm font-bold text-ink shadow-md">
            Before
          </span>
        )}
        {displayedSplit < 98 && (
          <span className="pointer-events-none absolute right-3 top-3 z-20 rounded-full bg-white px-3 py-1 text-sm font-bold text-ink shadow-md">
            After
          </span>
        )}

        {/* Divider + handle (visual only; the range input below is the control) */}
        <div aria-hidden="true" className={`pointer-events-none absolute inset-y-0 z-10 w-1 bg-accent${lockedSplit !== undefined ? " hidden" : ""}`} style={{ left: `calc(${displayedSplit}% - 2px)` }}>
          <span className="absolute left-1/2 top-[58%] flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-accent text-white shadow-md">
            <svg
              viewBox="0 0 24 24"
              className="h-5 w-5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="m9 7-5 5 5 5" />
              <path d="m15 7 5 5-5 5" />
            </svg>
          </span>
        </div>

        <input
          type="range"
          min={0}
          max={100}
          value={Math.round(displayedSplit)}
          onChange={(e) => {
            pauseForUser();
            setSplit(Number(e.target.value));
          }}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          aria-label="Comparison slider. Use the arrow keys to move between your photo and the AI preview."
          aria-valuetext={`${Math.round(displayedSplit)}% your photo, ${100 - Math.round(displayedSplit)}% AI preview`}
          disabled={lockedSplit !== undefined}
          className={`absolute inset-y-0 h-full w-12 cursor-ew-resize appearance-none bg-transparent opacity-0 [&::-webkit-slider-runnable-track]:bg-transparent [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:bg-transparent [&::-webkit-slider-thumb]:opacity-0 [&::-moz-range-track]:bg-transparent [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-transparent [&::-moz-range-thumb]:opacity-0${lockedSplit !== undefined ? " hidden" : ""}`}
          style={{ left: `calc(${displayedSplit}% - 24px)` }}
        />
      </div>
      {showHint && lockedSplit === undefined && (
        <p className="mt-2 text-base">
          Drag the handle, or tab to it and use the arrow keys. The right side is the
          AI preview; the left is your original photo.
        </p>
      )}
    </div>
  );
}
