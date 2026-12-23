import type { Language } from "./locale";

const HERO_COPY = {
  en: {
    eyebrow: "The adaptive edit",
    headlineLine1: "Style that",
    headlineLine2: "fits you.",
    lead: "Adaptive fashion, made for real bodies.",
    paragraph:
      "Discover clothes designed for the way you move. See how they look seated, standing, or with a prosthesis in our virtual try-on studio.",
    tryOn: "Try it on",
    shopCollection: "Shop the collection",
  },
  es: {
    eyebrow: "La selección adaptativa",
    headlineLine1: "Estilo que",
    headlineLine2: "te queda.",
    lead: "Moda adaptativa, hecha para cuerpos reales.",
    paragraph:
      "Descubre ropa pensada para moverte a tu manera. Mírala en postura sentada, de pie o con una prótesis en nuestro estudio de prueba virtual.",
    tryOn: "Pruébalo",
    shopCollection: "Ver la colección",
  },
} as const;

export function heroCopy(lang: Language) {
  return HERO_COPY[lang] ?? HERO_COPY.en;
}
