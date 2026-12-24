/**
 * Colourimetry for the assistant's "Colorimetry Match" card.
 *
 * A profile is derived from the person in the studio — a demo model's
 * catalogue profile, or a lightweight skin-tone sample taken from an
 * uploaded photo on a small canvas (nothing leaves the device). If
 * sampling fails outright we fall back to a deterministic pick seeded by
 * the file, so the card still appears offline. The studio notifies the
 * assistant through the `faya:colorimetry-ready` window event.
 */

export const COLORIMETRY_EVENT = "faya:colorimetry-ready";

export type ColourSwatch = { name: string; hex: string };

export type RecommendedPiece = {
  garmentId: string;
  /** One short line on why this colour flatters the undertone. */
  reason: string;
};

export type ColourProfile = {
  id: string;
  /** Seasonal title shown in the warm serif header, e.g. "Warm Autumn". */
  title: string;
  /** One-line undertone note under the title. */
  undertoneNote: string;
  best: ColourSwatch[];
  avoid: ColourSwatch[];
  avoidNote: string;
  pieces: RecommendedPiece[];
};

export type ColourMatchSource = "upload" | "demo" | "try-on";

export type ColourMatchDetail = {
  profileId: string;
  source: ColourMatchSource;
  /** Exact analyzed skin-tone hex for this person (never a static default). */
  toneHex?: string;
  /** Undertone label for the analyzed tone, e.g. "Warm golden". */
  toneLabel?: string;
};

export type SkinTone = {
  hex: string;
  label: string;
};

export function rgbToHex(r: number, g: number, b: number): string {
  const channel = (value: number) =>
    Math.round(Math.min(255, Math.max(0, value)))
      .toString(16)
      .padStart(2, "0")
      .toUpperCase();
  return `#${channel(r)}${channel(g)}${channel(b)}`;
}

/** Human label for a sampled tone, from its warmth and lightness. */
export function toneLabelForSample(sample: { r: number; g: number; b: number }): string {
  const warmth = sample.r - sample.b;
  const lightness = 0.299 * sample.r + 0.587 * sample.g + 0.114 * sample.b;
  const temperature = warmth >= 35 ? "Warm" : warmth <= 12 ? "Cool" : "Neutral";
  const depth =
    lightness < 85
      ? "deep"
      : lightness < 135
        ? "medium-deep"
        : lightness < 185
          ? "medium"
          : lightness < 215
            ? "light-medium"
            : "light";
  return `${temperature} ${depth}`;
}

const SEEDED_TONES: SkinTone[] = [
  { hex: "#8D5A4E", label: "Cool medium" },
  { hex: "#9C6B30", label: "Warm golden" },
  { hex: "#E8B98F", label: "Light warm" },
  { hex: "#C99B8A", label: "Cool light-medium" },
  { hex: "#6E4630", label: "Warm deep" },
  { hex: "#D9A57E", label: "Warm light-medium" },
];

export const COLOUR_PROFILES: Record<string, ColourProfile> = {
  "warm-autumn": {
    id: "warm-autumn",
    title: "Warm Autumn",
    undertoneNote: "Golden, warm undertones — earthy richness flatters you most.",
    best: [
      { name: "Olive", hex: "#70743C" },
      { name: "Terracotta", hex: "#B5623F" },
      { name: "Warm Cream", hex: "#EFE6D4" },
      { name: "Espresso", hex: "#4A2E22" },
    ],
    avoid: [
      { name: "Icy Blue", hex: "#A9C6DE" },
      { name: "Cool Grey", hex: "#9AA3AD" },
    ],
    avoidNote: "Icy blues and blue-greys tend to wash out a warm undertone.",
    pieces: [
      {
        garmentId: "olive-overshirt",
        reason: "Olive harmonises with golden undertones without competing with them.",
      },
      {
        garmentId: "terracotta-wrap-dress",
        reason: "Terracotta echoes the warmth in your skin, so your face stays the focus.",
      },
      {
        garmentId: "camel-cardigan",
        reason: "Camel sits beside warm neutrals — soft definition, never harsh contrast.",
      },
    ],
  },
  "cool-deep": {
    id: "cool-deep",
    title: "Cool Deep",
    undertoneNote: "Cool, deep contrast — jewel tones and crisp neutrals read sharpest.",
    best: [
      { name: "Deep Navy", hex: "#26314F" },
      { name: "Burgundy", hex: "#6E2233" },
      { name: "Charcoal", hex: "#3E4145" },
      { name: "Bright White", hex: "#F7F5F0" },
    ],
    avoid: [
      { name: "Rust Orange", hex: "#A85B38" },
      { name: "Camel", hex: "#B58A5F" },
    ],
    avoidNote: "Muted rust and camel can flatten cool depth and look a little dull.",
    pieces: [
      {
        garmentId: "navy-blazer",
        reason: "Deep navy mirrors cool depth — crisp, polished, unmistakably you.",
      },
      {
        garmentId: "burgundy-corduroy-pinafore-dress",
        reason: "Burgundy picks up the cool rose in your skin for a rich, even glow.",
      },
      {
        garmentId: "charcoal-zip-jacket",
        reason: "Charcoal gives clean contrast without the severity of pure black.",
      },
    ],
  },
  "soft-spring": {
    id: "soft-spring",
    title: "Soft Spring",
    undertoneNote: "Light, warm clarity — soft blush and warm cream keep your luminosity.",
    best: [
      { name: "Blush", hex: "#C99B96" },
      { name: "Warm Cream", hex: "#EFE6D4" },
      { name: "Camel", hex: "#B58A5F" },
      { name: "Mid Blue", hex: "#5B7CA6" },
    ],
    avoid: [
      { name: "Black", hex: "#1F1E1C" },
      { name: "Deep Olive", hex: "#556035" },
    ],
    avoidNote: "Heavy black and deep olive can overwhelm a lighter, softer clarity.",
    pieces: [
      {
        garmentId: "blush-floral-wrap-dress",
        reason: "Blush lifts softness and echoes a fresh, even warmth at the face.",
      },
      {
        garmentId: "cream-crewneck-sweatshirt",
        reason: "Warm cream brightens the whole look without washing you out.",
      },
      {
        garmentId: "mid-blue-pull-on-jeans",
        reason: "Mid-blue keeps the palette fresh and light rather than heavy.",
      },
    ],
  },
  "cool-soft-summer": {
    id: "cool-soft-summer",
    title: "Cool Soft Summer",
    undertoneNote: "Muted cool harmony — dusty blues and soft charcoals over saturated earth.",
    best: [
      { name: "Dusty Blue", hex: "#7FA0C4" },
      { name: "Soft Charcoal", hex: "#5A5E63" },
      { name: "Dusty Blush", hex: "#C4A3A0" },
      { name: "Soft Cream", hex: "#EFE6D4" },
    ],
    avoid: [
      { name: "Terracotta", hex: "#B5623F" },
      { name: "Olive", hex: "#70743C" },
    ],
    avoidNote: "Saturated terracotta and olive can look muddy against cool softness.",
    pieces: [
      {
        garmentId: "navy-shirt-dress",
        reason: "Softened navy frames you with calm, cool polish — never a glare.",
      },
      {
        garmentId: "mid-blue-pull-on-jeans",
        reason: "Dusty mid-blue sits in your harmony range and pairs with everything.",
      },
      {
        garmentId: "charcoal-zip-joggers",
        reason: "Soft charcoal grounds the outfit gently, without harsh contrast.",
      },
    ],
  },
};

export const DEFAULT_PROFILE_ID = "warm-autumn";

const DEMO_PROFILE_IDS: Record<string, string> = {
  "wheelchair-model-1": "cool-deep",
  "seated-bench-model": "warm-autumn",
  "prosthetic-model": "soft-spring",
};

export function profileForDemoModel(demoId: string): ColourProfile {
  const profileId = DEMO_PROFILE_IDS[demoId] ?? DEFAULT_PROFILE_ID;
  return COLOUR_PROFILES[profileId] ?? COLOUR_PROFILES[DEFAULT_PROFILE_ID];
}

/**
 * Each demo model's own analyzed skin tone. These travel with the match
 * event, so switching models always changes the displayed tone and palette.
 */
const DEMO_SKIN_TONES: Record<string, SkinTone> = {
  "wheelchair-model-1": { hex: "#8D5A4E", label: "Cool medium" },
  "seated-bench-model": { hex: "#9C6B30", label: "Warm golden" },
  "prosthetic-model": { hex: "#E8B98F", label: "Light warm" },
};

const PROFILE_FALLBACK_TONES: Record<string, SkinTone> = {
  "warm-autumn": { hex: "#9C6B30", label: "Warm golden" },
  "cool-deep": { hex: "#8D5A4E", label: "Cool medium" },
  "soft-spring": { hex: "#E8B98F", label: "Light warm" },
  "cool-soft-summer": { hex: "#C99B8A", label: "Cool light-medium" },
};

export function skinToneForDemoModel(demoId: string): SkinTone {
  const own = DEMO_SKIN_TONES[demoId];
  if (own) return own;
  const profileId = DEMO_PROFILE_IDS[demoId] ?? DEFAULT_PROFILE_ID;
  return PROFILE_FALLBACK_TONES[profileId] ?? PROFILE_FALLBACK_TONES[DEFAULT_PROFILE_ID];
}

export function profileById(profileId: string): ColourProfile | null {
  return COLOUR_PROFILES[profileId] ?? null;
}

/** Classify an averaged skin sample by warmth and lightness. */
export function profileFromSkinSample(sample: {
  r: number;
  g: number;
  b: number;
}): ColourProfile {
  const warmth = sample.r - sample.b;
  const lightness = 0.299 * sample.r + 0.587 * sample.g + 0.114 * sample.b;
  let profileId: string;
  if (warmth > 30) {
    profileId = lightness >= 175 ? "soft-spring" : "warm-autumn";
  } else {
    profileId = lightness >= 140 ? "cool-soft-summer" : "cool-deep";
  }
  return COLOUR_PROFILES[profileId] ?? COLOUR_PROFILES[DEFAULT_PROFILE_ID];
}

function seededHash(seed: string): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return hash;
}

function seededFallbackProfile(seed: string): ColourProfile {
  const ids = Object.keys(COLOUR_PROFILES);
  const profileId = ids[seededHash(seed) % ids.length] ?? DEFAULT_PROFILE_ID;
  return COLOUR_PROFILES[profileId] ?? COLOUR_PROFILES[DEFAULT_PROFILE_ID];
}

export type PhotoToneAnalysis = {
  profile: ColourProfile;
  toneHex: string;
  toneLabel: string;
};

/** Deterministic fallback analysis when a photo can't be sampled. */
function seededAnalysis(seed: string): PhotoToneAnalysis {
  const hash = seededHash(seed);
  const profile = seededFallbackProfile(seed);
  const tone = SEEDED_TONES[hash % SEEDED_TONES.length] ?? SEEDED_TONES[0];
  return { profile, toneHex: tone.hex, toneLabel: tone.label };
}

/**
 * Average skin-like pixel colour from an uploaded photo (downscaled on a
 * canvas, entirely on-device). Null when the image can't be read or holds
 * no usable pixels; centre-region average is the fallback sample.
 */
async function sampleSkinAverage(
  file: File,
): Promise<{ r: number; g: number; b: number } | null> {
  try {
    const bitmap = await createImageBitmap(file);
    try {
      const size = 80;
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) return null;
      // Cover-crop the centre so faces near the middle dominate the sample.
      const scale = Math.max(size / bitmap.width, size / bitmap.height);
      const w = bitmap.width * scale;
      const h = bitmap.height * scale;
      ctx.drawImage(bitmap, (size - w) / 2, (size - h) / 2, w, h);
      const { data } = ctx.getImageData(0, 0, size, size);

      let rSum = 0;
      let gSum = 0;
      let bSum = 0;
      let count = 0;
      let cRSum = 0;
      let cGSum = 0;
      let cBSum = 0;
      let cCount = 0;
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        cRSum += r;
        cGSum += g;
        cBSum += b;
        cCount += 1;
        const warmth = r - b;
        const skinLike =
          r > 60 && r > g && g >= b - 6 && warmth >= 8 && warmth <= 140 && r - g <= 90;
        if (skinLike) {
          rSum += r;
          gSum += g;
          bSum += b;
          count += 1;
        }
      }
      if (count >= 40) {
        return { r: rSum / count, g: gSum / count, b: bSum / count };
      }
      if (cCount > 0) {
        return { r: cRSum / cCount, g: cGSum / cCount, b: cBSum / cCount };
      }
      return null;
    } finally {
      bitmap.close();
    }
  } catch {
    return null;
  }
}

/**
 * Full analysis of an uploaded photo: seasonal profile plus the exact
 * sampled skin-tone hex and undertone label. Falls back to a seeded
 * analysis when the image can't be sampled.
 */
export async function analyzePhotoTone(file: File): Promise<PhotoToneAnalysis> {
  const seed = `${file.name}-${file.size}-${file.lastModified}`;
  const sample = await sampleSkinAverage(file);
  if (!sample) return seededAnalysis(seed);
  return {
    profile: profileFromSkinSample(sample),
    toneHex: rgbToHex(sample.r, sample.g, sample.b),
    toneLabel: toneLabelForSample(sample),
  };
}

/** Seasonal profile for an uploaded photo (see analyzePhotoTone for tone). */
export async function profileForPhoto(file: File): Promise<ColourProfile> {
  return (await analyzePhotoTone(file)).profile;
}

/** Notify the assistant (listening on the same window) that a match is ready. */
export function notifyColourMatch(detail: ColourMatchDetail): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<ColourMatchDetail>(COLORIMETRY_EVENT, { detail }));
}
