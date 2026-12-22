# FitAsYouAre

Inclusive virtual try-on for wheelchair users, people with prosthetics or limited
mobility, and blind and low-vision shoppers. HackTheFashion Global'26 —
Fashion for Everyone track.

## Run it

```powershell
npm install
npm run dev
```

Then open http://localhost:3000 in your browser.

## Keys and access code (do this first)

1. Open `.env.local` and replace the placeholder with your real key:

   ```
   CLOTHSY_API_KEY="clothsy_live_..."
   JUDGE_ACCESS_CODE="HACK26"
   ```

2. Restart the dev server after changing `.env.local`.
3. `.env.local` is git-ignored (see `.gitignore`); `.env.example` is the tracked template.
   The Clothsy key is only read by the server route (`app/api/tryon/route.ts`) —
   never put a `NEXT_PUBLIC_` prefix on it.

Live try-ons are gated: use the “Access code” button in the header and enter
the judge access code once (default `HACK26` until you change it). Browsing
demo models works without a code.

## Add your real demo photos

Real photos currently sit in:

- `public/demo/model.jpeg` — the primary seated demo model (adult in a manual
  wheelchair, facing the camera). To add more demo models, drop JPEG/PNG files
  in `public/demo/` and add entries to `DEMO_MODELS` in `lib/catalog.ts`.
- `public/garments/*.jpg` — the 18 real product photos cropped from the
  catalog grids. Update `imageSrc` in `lib/catalog.ts` if you replace any
  (see `GARMENTS`). While you're there, sharpen
  each `apiTitle` (descriptive, ≤120 chars) — it guides garment placement —
  and the styling fields, which feed the spoken descriptions.

## How a try-on works

Pick a garment in the collection (the header categories filter it: All,
Seated Fit, Easy Closure, Outerwear) and press **Try it on** to load it into
the studio. Then: Browser → `POST /api/tryon` (multipart: photo or demo model, garment, consent,
request id) → server uploads images to Clothsy with the `clothsy-ai` SDK,
creates the try-on with an `Idempotency-Key` (retries never double-charge) →
browser polls `GET /api/tryon?id=…` every 3s → Before/After slider + Audio Stylist.

Retailer mode: upload one garment (flat lay/hanger) plus a plain-words name;
it is previewed on a demo model — no studio shoot.

## Accessibility

Keyboard-first throughout: skip link, native radios, a range-input comparison
slider (arrow keys), `aria-live` generation announcements, visible focus,
WCAG-conscious contrast, reduced-motion support, and an Audio Stylist
(Web Speech API) whose every word is also shown as text.
