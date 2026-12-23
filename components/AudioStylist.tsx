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
  // Transcript collapsed by default so Download/Save stay above the fold;
  // auto-open when speech is unavailable (the text is the only access then).
  const [descOpen, setDescOpen] = useState(() => !speechSupported());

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
      className="rounded-xl border border-[#E5E0D8] bg-[#F4F1EA] px-5 py-4 text-[#1A1817] shadow-sm sm:px-7 sm:py-4"
    >
      <div className="flex flex-wrap items-center gap-4">
        <button
          type="button"
          onClick={handlePlayPause}
          disabled={!supported}
          aria-label={playLabel}
          aria-describedby={!supported ? "audio-unsupported" : undefined}
          className="grid h-13 w-13 shrink-0 place-items-center rounded-full bg-[#6B5E3F] text-xl font-bold text-white shadow-sm transition-colors duration-150 hover:bg-[#544A31] disabled:cursor-not-allowed disabled:opacity-60"
        >
          <span aria-hidden="true">{phase === "playing" ? "❚❚" : "▶"}</span>
        </button>

        <div className="min-w-40 flex-1">
          <h2 id="audio-stylist-heading" className="font-display text-2xl font-medium leading-tight text-[#1A1817]">
            Audio Stylist
          </h2>
          <p aria-live="polite" className="font-bold text-[#6B655D]">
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
              className="rounded-lg bg-[#6B5E3F] px-5 py-2.5 font-bold text-white transition-colors duration-150 hover:bg-[#544A31] disabled:cursor-not-allowed disabled:opacity-60"
            >
              Listen
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={handlePlayPause}
                className="rounded-lg bg-[#6B5E3F] px-5 py-2.5 font-bold text-white transition-colors duration-150 hover:bg-[#544A31]"
              >
                {phase === "playing" ? "Pause" : "Resume"}
              </button>
              <button
                type="button"
                onClick={handleStop}
                className="rounded-lg border border-[#6B655D]/50 px-5 py-2.5 font-bold text-[#1A1817] transition-colors duration-150 hover:border-[#6B5E3F] hover:bg-white"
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

      <button
        type="button"
        aria-expanded={descOpen}
        aria-controls="audio-full-description"
        onClick={() => setDescOpen((v) => !v)}
        className="mt-3 font-bold text-[#544A31] underline decoration-[#6B5E3F] decoration-2 underline-offset-4 transition-colors duration-150 hover:text-[#6B5E3F] focus-visible:outline focus-visible:outline-3 focus-visible:outline-[#6B5E3F] focus-visible:outline-offset-4"
      >
        {descOpen ? "Hide full description" : "Read full description"}
      </button>

      <div
        id="audio-full-description"
        className={descOpen ? "mt-5 rounded-lg border border-[#E5E0D8] bg-white/70 p-4 sm:p-5" : "hidden"}
      >
        <h3 className="font-bold text-[#1A1817]">Full description</h3>
        <p className="mt-1 max-w-4xl text-lg leading-relaxed text-[#45403A]">{script}</p>
      </div>
    </section>
  );
}
