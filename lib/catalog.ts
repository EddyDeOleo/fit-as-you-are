/**
 * Catalog contract — 15 real product photos cropped from the three
 * 3x2 catalog grids (shirts, trousers, dresses) into
 * /public/garments as 3:4 JPEGs on the sheets' off-white background.
 * - `apiTitle` is sent to Clothsy as `title` (max 120 chars); descriptive
 *   titles measurably improve garment placement, so write them like a dresser, not a SKU.
 * - The styling fields feed the Audio Stylist script and every aria-label.
 * - Every item is clothing and eligible for virtual try-on.
 */

/** Outfit slot: a top, a bottom, or a full-body piece (dress). An outfit is
 *  either one piece, or one top + one bottom — never two of the same slot. */
export type GarmentSlot = "top" | "bottom" | "full";

export const SLOT_LABELS: Record<GarmentSlot, string> = {
  top: "Top",
  bottom: "Bottom",
  full: "Full look",
};

export type GarmentTag =
  | "Seated Fit"
  | "Easy Closure"
  | "Outerwear"
  | "Dresses"
  | "Bottoms";

export const CATEGORIES = [
  "All",
  "Seated Fit",
  "Easy Closure",
  "Outerwear",
  "Dresses",
  "Bottoms",
] as const;
export type Category = (typeof CATEGORIES)[number];

export type Garment = {
  id: string;
  name: string;
  /** USD whole dollars */
  price: number;
  tags: GarmentTag[];
  kind: "garment" | "footwear";
  slot: GarmentSlot;
  apiTitle: string;
  colourName: string;
  colourHex: string;
  fabric: string;
  occasion: string;
  pairWith: string;
  contrastNote: string;
  fitNote: string;
  /** One concise adaptive-benefit line for catalog cards */
  benefit: string;
  imageSrc: string;
};

export type DemoModel = {
  id: string;
  /** Short visible caption under the card image */
  caption: string;
  description: string;
  imageSrc: string;
};

export const DEMO_MODELS: DemoModel[] = [
  {
    id: "wheelchair-model-1",
    caption: "Wheelchair",
    description:
      "Adult model with short dark hair seated in a manual wheelchair facing the camera, wearing a grey t-shirt, navy sweatpants, and light grey sneakers, feet resting on the wheelchair footrests.",
    imageSrc: "/demo/model.jpeg",
  },
  {
    id: "seated-bench-model",
    caption: "Seated bench",
    description:
      "Adult model with shoulder-length dark locs seated on a wooden bench facing the camera, wearing a grey t-shirt, navy trousers, and white sneakers, both feet flat on the wooden floor.",
    imageSrc: "/demo/model-seated-bench.jpeg",
  },
  {
    id: "prosthetic-model",
    caption: "Prosthetic leg",
    description:
      "Adult model with short dark hair and a trimmed beard seated on a wooden stool facing the camera, wearing a grey t-shirt and navy shorts, with a black carbon-fibre prosthetic left leg ending in a black sneaker, and a natural right leg in a matching black sneaker resting on the floor.",
    imageSrc: "/demo/model-prosthetic.jpeg",
  },
];

export const GARMENTS: Garment[] = [
  {
    id: "rust-linen-shirt",
    name: "Rust Linen Shirt",
    price: 68,
    slot: "top",
    tags: ["Seated Fit", "Easy Closure"],
    kind: "garment",
    apiTitle: "Rust-orange long-sleeve linen button-down shirt, relaxed tailored seated fit",
    colourName: "rust orange",
    colourHex: "#A85B38",
    fabric: "breathable woven linen",
    occasion: "smart daytime and relaxed evenings",
    pairWith: "navy chino trousers or black pull-on jeans",
    contrastNote:
      "Warm rust is high contrast against deep navy and black, softer against cream.",
    fitNote:
      "Longer back hem and room through the seated waist, so it stays smooth over the lap. Front buttons open fully for seated dressing.",
    benefit: "Opens fully in front for seated dressing",
    imageSrc: "/garments/rust-linen-shirt.jpg",
  },
  {
    id: "navy-blazer",
    name: "Navy Blazer",
    price: 145,
    slot: "top",
    tags: ["Outerwear", "Seated Fit"],
    kind: "garment",
    apiTitle: "Navy single-button blazer with soft tailoring, worn over knitwear, seated fit",
    colourName: "deep navy",
    colourHex: "#232E4A",
    fabric: "smooth wool-blend crepe",
    occasion: "work and polished evenings",
    pairWith: "a cream sweatshirt underneath, with charcoal joggers or navy chinos",
    contrastNote: "Deep navy reads formal against cream, and quiet against black.",
    fitNote:
      "Unstructured shoulders and a clean back panel layer comfortably over a seated posture, with room to reach and turn.",
    benefit: "Layers over seated posture, no pulling",
    imageSrc: "/garments/navy-blazer.jpg",
  },
  {
    id: "cream-crewneck-sweatshirt",
    name: "Cream Crewneck Sweatshirt",
    price: 58,
    slot: "top",
    tags: ["Seated Fit"],
    kind: "garment",
    apiTitle: "Cream crewneck sweatshirt in soft loopback cotton, relaxed seated drape",
    colourName: "cream",
    colourHex: "#EFE6D4",
    fabric: "soft loopback cotton fleece",
    occasion: "cozy daytime layering",
    pairWith: "mid-blue pull-on jeans",
    contrastNote:
      "Cream is light and low contrast against white, warm and clear against navy and denim blue.",
    fitNote:
      "Relaxed torso and ribbed cuffs cut for resting arms, with a straight hem that sits neatly at the lap while seated.",
    benefit: "Straight hem sits neatly at the lap",
    imageSrc: "/garments/cream-crewneck-sweatshirt.jpg",
  },
  {
    id: "charcoal-zip-jacket",
    name: "Charcoal Zip Jacket",
    price: 98,
    slot: "top",
    tags: ["Outerwear", "Easy Closure", "Seated Fit"],
    kind: "garment",
    apiTitle: "Charcoal cropped zip-front jacket with a clean collar, seated-friendly hem",
    colourName: "charcoal grey",
    colourHex: "#3E4145",
    fabric: "smooth woven twill",
    occasion: "light layering for cooler days",
    pairWith: "a cream sweatshirt underneath, and navy chino trousers",
    contrastNote: "Charcoal is a quiet mid-dark against cream and rust, softer against black.",
    fitNote:
      "Cropped front clears the lap while seated, and the full front zip opens flat for easy dressing.",
    benefit: "Full zip opens flat for easy dressing",
    imageSrc: "/garments/charcoal-zip-jacket.jpg",
  },
  {
    id: "olive-overshirt",
    name: "Olive Overshirt",
    price: 84,
    slot: "top",
    tags: ["Outerwear", "Seated Fit", "Easy Closure"],
    kind: "garment",
    apiTitle: "Olive-green buttoned overshirt with two chest pockets, relaxed seated fit",
    colourName: "olive green",
    colourHex: "#5F6B3F",
    fabric: "sturdy cotton twill",
    occasion: "everyday layering",
    pairWith: "a cream crewneck underneath, and mid-blue pull-on jeans",
    contrastNote: "Olive is clear against cream and denim blue, quieter against charcoal.",
    fitNote:
      "Room through the shoulders and a longer back hem layer over seated posture without pulling at the lap.",
    benefit: "Longer back hem, room through shoulders",
    imageSrc: "/garments/olive-overshirt.jpg",
  },
  {
    id: "camel-cardigan",
    name: "Camel Cardigan",
    price: 76,
    slot: "top",
    tags: ["Seated Fit", "Easy Closure"],
    kind: "garment",
    apiTitle: "Camel V-neck button cardigan in fine knit, relaxed drape for seated wear",
    colourName: "camel",
    colourHex: "#B58A5F",
    fabric: "fine soft knit",
    occasion: "soft layering at home and out",
    pairWith: "the black long-sleeve midi dress, or navy chinos with a white tee",
    contrastNote: "Camel is warm against cream and black, softer against navy.",
    fitNote:
      "Front buttons open fully for seated dressing, with a relaxed torso and sleeves cut for resting arms.",
    benefit: "Front buttons open fully while seated",
    imageSrc: "/garments/camel-cardigan.jpg",
  },
  {
    id: "navy-chino-trousers",
    name: "Navy Chino Trousers",
    price: 72,
    slot: "bottom",
    tags: ["Bottoms", "Seated Fit"],
    kind: "garment",
    apiTitle: "Navy straight-leg chino trousers with a higher back rise, designed for seated wear",
    colourName: "deep navy",
    colourHex: "#26314F",
    fabric: "cotton twill with stretch",
    occasion: "work and polished casual days",
    pairWith: "the rust linen shirt, or the camel cardigan",
    contrastNote: "Deep navy is high contrast against rust, cream, and camel.",
    fitNote:
      "Higher rise at the back and a seated knee break with flat seams, so there is no pulling at the lap.",
    benefit: "Higher back rise, flat seams at lap",
    imageSrc: "/garments/navy-chino-trousers.jpg",
  },
  {
    id: "charcoal-zip-joggers",
    name: "Charcoal Zip Joggers",
    price: 64,
    slot: "bottom",
    tags: ["Bottoms", "Easy Closure", "Seated Fit"],
    kind: "garment",
    apiTitle: "Charcoal joggers with elastic waist and ankle zips, easy pull-on seated fit",
    colourName: "charcoal grey",
    colourHex: "#43464A",
    fabric: "soft sweatshirt fleece",
    occasion: "relaxed everyday comfort",
    pairWith: "the cream crewneck sweatshirt",
    contrastNote: "Charcoal sits between black and grey: clear against cream, gentle against navy.",
    fitNote:
      "Elastic waist pulls on without a fly, ankle zips open wide over shoes or braces, and the seated knee is pre-shaped.",
    benefit: "Pulls on — elastic waist, no fly",
    imageSrc: "/garments/charcoal-zip-joggers.jpg",
  },
  {
    id: "mid-blue-pull-on-jeans",
    name: "Mid-Blue Pull-On Jeans",
    price: 78,
    slot: "bottom",
    tags: ["Bottoms", "Easy Closure", "Seated Fit"],
    kind: "garment",
    apiTitle: "Mid-blue straight jeans with an elastic pull-on waist, designed for seated wear",
    colourName: "mid-blue denim",
    colourHex: "#5B7CA6",
    fabric: "stretch denim",
    occasion: "everyday wear, dressed up or down",
    pairWith: "the rust linen shirt or olive overshirt",
    contrastNote: "Mid-blue denim is clear against rust, cream, and olive.",
    fitNote:
      "Elastic pull-on waist with a higher back rise, flat seams and a seated knee break for comfort at the lap.",
    benefit: "Elastic waist with a higher back rise",
    imageSrc: "/garments/mid-blue-pull-on-jeans.jpg",
  },
  {
    id: "terracotta-wrap-dress",
    name: "Terracotta Wrap Dress",
    price: 96,
    slot: "full",
    tags: ["Dresses", "Easy Closure", "Seated Fit"],
    kind: "garment",
    apiTitle: "Terracotta short-sleeve wrap midi dress with tie waist, draped for seated wear",
    colourName: "terracotta",
    colourHex: "#B5623F",
    fabric: "breathable woven fabric",
    occasion: "daytime events and dinners",
    pairWith: "the camel cardigan as a cooler-weather layer",
    contrastNote: "Terracotta is warm and high contrast against cream and navy.",
    fitNote:
      "Wrap bodice adjusts by tying, and the skirt is cut to drape over a seated lap without riding up.",
    benefit: "Wrap ties to adjust; drapes over lap",
    imageSrc: "/garments/terracotta-wrap-dress.jpg",
  },
  {
    id: "navy-shirt-dress",
    name: "Navy Shirt Dress",
    price: 110,
    slot: "full",
    tags: ["Dresses", "Easy Closure", "Seated Fit"],
    kind: "garment",
    apiTitle: "Navy long-sleeve button-front shirt dress, straight seated drape to the knee",
    colourName: "deep navy",
    colourHex: "#26314F",
    fabric: "matte knit crepe",
    occasion: "work and formal daytime",
    pairWith: "gold-toned jewellery",
    contrastNote: "Deep navy is formal against gold and cream, gentle against black.",
    fitNote:
      "Full front buttons open flat for seated dressing, with a straight skirt that falls cleanly over the lap.",
    benefit: "Buttons open flat for seated dressing",
    imageSrc: "/garments/navy-shirt-dress.jpg",
  },
  {
    id: "olive-tiered-dress",
    name: "Olive Tiered Dress",
    price: 84,
    slot: "full",
    tags: ["Dresses", "Seated Fit"],
    kind: "garment",
    apiTitle: "Olive-green tiered midi dress with three-quarter sleeves, relaxed seated drape",
    colourName: "olive green",
    colourHex: "#70743C",
    fabric: "soft jersey knit",
    occasion: "relaxed gatherings and weekends",
    pairWith: "the charcoal zip jacket",
    contrastNote: "Olive is clear against cream and brown, softer against charcoal.",
    fitNote:
      "Tiered skirt flares over a seated lap without clinging, and the relaxed bodice leaves room to move.",
    benefit: "Tiered skirt flares over a seated lap",
    imageSrc: "/garments/olive-tiered-dress.jpg",
  },
  {
    id: "black-long-sleeve-midi-dress",
    name: "Black Long-Sleeve Midi Dress",
    price: 88,
    slot: "full",
    tags: ["Dresses", "Seated Fit"],
    kind: "garment",
    apiTitle: "Black long-sleeve crew-neck midi dress in soft jersey, straight seated drape",
    colourName: "black",
    colourHex: "#1F1E1C",
    fabric: "soft jersey knit",
    occasion: "from daytime to evening with one layer swap",
    pairWith: "the camel cardigan over the shoulders",
    contrastNote: "Black is deep against camel, cream, and white soles.",
    fitNote:
      "Straight midi drape falls over a seated lap without riding up, with sleeves cut for resting arms.",
    benefit: "Straight drape falls over the lap",
    imageSrc: "/garments/black-long-sleeve-midi-dress.jpg",
  },
  {
    id: "blush-floral-wrap-dress",
    name: "Blush Floral Wrap Dress",
    price: 104,
    slot: "full",
    tags: ["Dresses", "Easy Closure", "Seated Fit"],
    kind: "garment",
    apiTitle: "Blush-pink floral wrap dress with short flutter sleeves, soft seated drape",
    colourName: "blush pink floral",
    colourHex: "#C99B96",
    fabric: "light floral woven fabric",
    occasion: "weddings, garden parties, and celebrations",
    pairWith: "the camel cardigan as a layer",
    contrastNote: "Blush floral is soft against cream, richer against burgundy tones.",
    fitNote:
      "Wrap front adjusts at the waist and the flutter skirt drapes over a seated lap without clinging.",
    benefit: "Wrap adjusts at waist, soft drape",
    imageSrc: "/garments/blush-floral-wrap-dress.jpg",
  },
  {
    id: "burgundy-corduroy-pinafore-dress",
    name: "Burgundy Corduroy Pinafore Dress",
    price: 118,
    slot: "full",
    tags: ["Dresses", "Easy Closure", "Seated Fit"],
    kind: "garment",
    apiTitle: "Burgundy corduroy button-front pinafore dress with wide straps and pockets",
    colourName: "burgundy",
    colourHex: "#6E2233",
    fabric: "soft corduroy",
    occasion: "autumn layering over knits",
    pairWith: "the cream crewneck sweatshirt underneath",
    contrastNote: "Burgundy is deep against cream and camel, softer against black.",
    fitNote:
      "Full button front opens flat for seated dressing, wide straps layer over knitwear, and the skirt falls over the lap.",
    benefit: "Button front opens flat for dressing",
    imageSrc: "/garments/burgundy-corduroy-pinafore-dress.jpg",
  },
];

export function garmentSpeechScript(g: Garment): string {
  return [
    `You are trying on the ${g.name}.`,
    `Colour: ${g.colourName}. ${g.contrastNote}`,
    `Fabric: ${g.fabric}. Best for ${g.occasion}.`,
    `Pair it with ${g.pairWith}.`,
    `Fit while seated: ${g.fitNote}`,
  ].join(" ");
}

/** Audio Stylist script for a whole outfit (1 piece, or top + bottom). */
export function outfitSpeechScript(garments: Garment[]): string {
  if (garments.length === 0) {
    return "No outfit selected yet. Choose a top, a bottom, or a dress in step 2, then press See it on me.";
  }
  if (garments.length === 1) return garmentSpeechScript(garments[0]);
  const [top, bottom] = garments;
  return [
    `Your outfit: the ${top.name} with the ${bottom.name}.`,
    `Colours: ${top.colourName} and ${bottom.colourName}. ${top.contrastNote} ${bottom.contrastNote}`,
    `Fabrics: ${top.fabric} and ${bottom.fabric}. Best for ${top.occasion}.`,
    `Fit while seated: ${top.fitNote} ${bottom.fitNote}`,
  ].join(" ");
}

export function garmentAriaLabel(g: Garment): string {
  return `${g.name}, ${g.colourName}, ${g.fabric}. ${g.tags.join(", ")}. For ${g.occasion}. ${g.fitNote}`;
}
