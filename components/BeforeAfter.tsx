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
}: BeforeAfterProps) {
  const [split, setSplit] = useState(sweep ? 15 : autoPlay ? 25 : 55);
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
    (autoPlay || sweep) && !reducedMotion && !hovered && !focused && !userPaused;

  useEffect(() => {
    if (!animating) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = now - last;
      last = now;
      if (sweep) {
        sweepMsRef.current = Math.min(SWEEP_MS, sweepMsRef.current + dt);
        const p = sweepMsRef.current / SWEEP_MS;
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
  }, [animating, sweep]);

  // Reduced motion: rest at 50% until the user takes manual control.
  const displayedSplit = reducedMotion && !userPaused ? 50 : split;

  const pauseForUser = useCallback(() => setUserPaused(true), []);

  function updateFromPointer(clientX: number) {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setSplit(Math.min(100, Math.max(0, Math.round(pct))));
  }

  return (
    <div>
      <div
        ref={containerRef}
        className="relative aspect-[3/4] w-full touch-none select-none overflow-hidden rounded-xl border border-soft bg-stone shadow-sm focus-within:outline focus-within:outline-3 focus-within:outline-accent focus-within:outline-offset-4"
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
        <img src={afterSrc} alt={afterAlt} className="absolute inset-0 h-full w-full object-cover object-top" draggable={false} />
        {/* Before (clipped) */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={beforeSrc}
          alt={beforeAlt}
          className="absolute inset-0 h-full w-full object-cover object-top"
          style={{ clipPath: `inset(0 ${100 - displayedSplit}% 0 0)` }}
          draggable={false}
        />

        <span className="pointer-events-none absolute left-3 top-3 z-20 rounded-md bg-ink px-3 py-1 text-sm font-bold text-paper">
          Before
        </span>
        <span className="pointer-events-none absolute right-3 top-3 z-20 rounded-md bg-ink px-3 py-1 text-sm font-bold text-paper">
          After
        </span>

        {/* Divider + handle (visual only; the range input below is the control) */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 z-10 w-1 bg-accent" style={{ left: `calc(${displayedSplit}% - 2px)` }}>
          <span className="absolute left-1/2 top-1/2 flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-[3px] border-ink bg-paper text-xl font-bold text-ink">
            ↔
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
          className="absolute inset-y-0 h-full w-12 cursor-ew-resize opacity-0"
          style={{ left: `calc(${displayedSplit}% - 24px)` }}
        />
      </div>
      {showHint && (
        <p className="mt-2 text-base">
          Drag the handle, or tab to it and use the arrow keys. The right side is the
          AI preview; the left is your original photo.
        </p>
      )}
    </div>
  );
}
