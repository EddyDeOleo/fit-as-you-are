/** Thin, honest wrapper around the Web Speech API. Every function is a no-op
 *  when speechSynthesis is unavailable; callers check `speechSupported()`
 *  and tell the user instead of pretending audio played. */

export function speechSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

type SpeakHandlers = {
  onEnd?: () => void;
  onError?: () => void;
};

export function speak(text: string, handlers: SpeakHandlers = {}): boolean {
  if (!speechSupported()) return false;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "en-US";
  utterance.rate = 0.95;
  const voices = window.speechSynthesis.getVoices();
  const voice =
    voices.find((v) => v.lang === "en-US" && v.default) ??
    voices.find((v) => v.lang.startsWith("en"));
  if (voice) utterance.voice = voice;
  utterance.onend = () => handlers.onEnd?.();
  utterance.onerror = () => handlers.onError?.();
  window.speechSynthesis.speak(utterance);
  return true;
}

export function pauseSpeech(): void {
  if (speechSupported()) window.speechSynthesis.pause();
}

export function resumeSpeech(): void {
  if (speechSupported()) window.speechSynthesis.resume();
}

export function stopSpeech(): void {
  if (speechSupported()) window.speechSynthesis.cancel();
}
