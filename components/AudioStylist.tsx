"use client";

import { useEffect, useState } from "react";
import { pauseSpeech, resumeSpeech, speak, speechSupported, stopSpeech } from "@/lib/speech";

type AudioStylistProps = {
  script: string;
  garmentName: string;
};

type SpeechPhase = "idle" | "playing" | "paused";

/**
 * Audio Stylist — a compact media player that reads the styling description
 * aloud with the Web Speech API. The identical text is always shown in the
 * transcript panel, so the description is never audio-only. A new garment
 * remounts this component (key={script} in Studio), stopping old narration.
 */
export default function AudioStylist({ script, garmentName }: AudioStylistProps) {
  const [phase, setPhase] = useState<SpeechPhase>("idle");
  const [supported] = useState(() => speechSupported());

  useEffect(() => {
    return () => stopSpeech();
  }, []);

  function handleListen() {
    const started = speak(script, {
      onEnd: () => setPhase("idle"),
      onError: () => setPhase("idle"),
    });
    if (started) setPhase("playing");
  }

  function handlePlayPause() {
    if (phase === "idle") {
      handleListen();
    } else if (phase === "playing") {
      pauseSpeech();
      setPhase("paused");
    } else {
      resumeSpeech();
      setPhase("playing");
    }
  }

  function handleStop() {
    stopSpeech();
    setPhase("idle");
  }

  const playLabel =
    phase === "playing"
      ? "Pause narration"
      : phase === "paused"
        ? "Resume narration"
        : `Listen to the description for the ${garmentName}`;

  return (
    <section
      aria-labelledby="audio-stylist-heading"
      className="on-dark rounded-xl bg-ink px-5 py-5 text-paper shadow-sm sm:px-7 sm:py-6"
    >
      <div className="flex flex-wrap items-center gap-4">
        <button
          type="button"
          onClick={handlePlayPause}
          disabled={!supported}
          aria-label={playLabel}
          aria-describedby={!supported ? "audio-unsupported" : undefined}
          className="grid h-13 w-13 shrink-0 place-items-center rounded-full bg-accent-bright text-xl font-bold text-ink shadow-sm transition-colors duration-150 hover:bg-paper disabled:cursor-not-allowed disabled:opacity-60"
        >
          <span aria-hidden="true">{phase === "playing" ? "❚❚" : "▶"}</span>
        </button>

        <div className="min-w-40 flex-1">
          <h2 id="audio-stylist-heading" className="font-display text-2xl font-medium leading-tight">
            Audio Stylist
          </h2>
          <p aria-live="polite" className="font-bold text-accent-bright">
            {phase === "playing"
              ? `Playing the ${garmentName} description`
              : phase === "paused"
                ? "Paused."
                : `Description for the ${garmentName}`}
          </p>
        </div>

        <div className="flex gap-2.5" role="group" aria-label="Audio controls">
          {phase === "idle" ? (
            <button
              type="button"
              onClick={handleListen}
              disabled={!supported}
              aria-describedby={!supported ? "audio-unsupported" : undefined}
              className="rounded-lg bg-paper px-5 py-2.5 font-bold text-ink transition-colors duration-150 hover:bg-accent-bright disabled:cursor-not-allowed disabled:opacity-60"
            >
              Listen
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={handlePlayPause}
                className="rounded-lg bg-paper px-5 py-2.5 font-bold text-ink transition-colors duration-150 hover:bg-accent-bright"
              >
                {phase === "playing" ? "Pause" : "Resume"}
              </button>
              <button
                type="button"
                onClick={handleStop}
                className="rounded-lg border border-paper/40 px-5 py-2.5 font-bold transition-colors duration-150 hover:bg-paper hover:text-ink"
              >
                Stop
              </button>
            </>
          )}
        </div>
      </div>

      {!supported && (
        <p id="audio-unsupported" className="mt-3 font-bold">
          Audio isn’t available in this browser — the full description is written below.
        </p>
      )}

      <div className="mt-5 rounded bg-paper/10 p-4 sm:p-5">
        <h3 className="font-bold text-stone-deep">Full description</h3>
        <p className="mt-1 max-w-4xl text-lg leading-relaxed text-paper">{script}</p>
      </div>
    </section>
  );
}
