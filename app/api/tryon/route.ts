import { readFile } from "node:fs/promises";
import path from "node:path";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { DEMO_MODELS, GARMENTS } from "@/lib/catalog";
import type { Garment } from "@/lib/catalog";
import type { CompletedTryOn } from "clothsy-ai";
import {
  TryOnNotConfiguredError,
  getClothsy,
} from "@/lib/clothsy-server";
import {
  ACCESS_COOKIE,
  expectedAccessCode,
  isAccessCookieValid,
} from "@/lib/access-server";

export const maxDuration = 60;

const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png"]);
const REQUEST_ID_PATTERN = /^[A-Za-z0-9_-]{8,128}$/;
const MAX_CUSTOM_KEY_LENGTH = 1024;

/**
 * Optional BYOK: a judge may bring their own Clothsy key (sent as the
 * `x-clothsy-api-key` header) so try-ons run on their key instead of the
 * site's. The key is used for this request only — never stored, logged,
 * or echoed back — and the judge access-code gate still applies either way.
 */
function requestClothsyKey(request: Request): string | undefined {
  const custom = request.headers.get("x-clothsy-api-key")?.trim() ?? "";
  return custom || undefined;
}

function customKeyProblem(request: Request): NextResponse | null {
  const custom = request.headers.get("x-clothsy-api-key")?.trim() ?? "";
  if (custom.length > MAX_CUSTOM_KEY_LENGTH) {
    return jsonError("That API key looks invalid. Please check it and try again.", 400);
  }
  return null;
}

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

/** Live try-on calls are gated behind the judge/testing access cookie so
 *  public visitors (and bots) cannot spend the team's credits. */
async function requireAccess(): Promise<NextResponse | null> {
  if (!expectedAccessCode()) {
    return jsonError(
      "Live try-on is not configured yet. Set JUDGE_ACCESS_CODE on the server.",
      503,
    );
  }
  const store = await cookies();
  if (!isAccessCookieValid(store.get(ACCESS_COOKIE)?.value)) {
    return jsonError(
      "Enter the judge access code first — it protects the team's try-on credits.",
      403,
    );
  }
  return null;
}

function requireSameOrigin(request: Request): NextResponse | null {
  const origin = request.headers.get("origin");
  if (!origin) return null;
  try {
    // Compare against the Host header, not request.url: Next may normalize
    // the URL host (e.g. localhost), which would reject same-origin calls
    // made from 127.0.0.1 during local testing.
    const host = request.headers.get("host") ?? new URL(request.url).host;
    if (new URL(origin).host !== host) {
      return jsonError("Requests must come from the FitAsYouAre site itself.", 403);
    }
  } catch {
    return jsonError("Requests must come from the FitAsYouAre site itself.", 403);
  }
  return null;
}

function validateImageFile(file: File, label: string): NextResponse | null {
  if (!ALLOWED_TYPES.has(file.type)) {
    return jsonError(`${label} must be a JPEG or PNG image.`, 400);
  }
  if (file.size === 0 || file.size > MAX_IMAGE_BYTES) {
    return jsonError(`${label} must be under 4 MB. Your photo is shrunk automatically — if this still appears, choose a smaller image.`, 400);
  }
  return null;
}

type OwnImage = { bytes: Uint8Array; filename: string; contentType: "image/jpeg" | "image/png" };

/**
 * Load one of our own catalog/demo images and hand its bytes to the SDK for
 * upload. Fetching through our own origin works locally and in production;
 * reading from disk is the fallback for serverless runtimes.
 */
async function loadOwnImage(request: Request, publicPath: string): Promise<OwnImage> {
  const filename = path.basename(publicPath);
  const contentType: OwnImage["contentType"] = filename.toLowerCase().endsWith(".png")
    ? "image/png"
    : "image/jpeg";
  try {
    const res = await fetch(new URL(publicPath, request.url));
    if (res.ok) {
      return { bytes: new Uint8Array(await res.arrayBuffer()), filename, contentType };
    }
  } catch {
    // Fall through to disk.
  }
  const bytes = await readFile(path.join(process.cwd(), "public", publicPath));
  return { bytes: new Uint8Array(bytes), filename, contentType };
}

function describeError(error: unknown): NextResponse {
  if (error instanceof TryOnNotConfiguredError) {
    return jsonError(error.message, 503);
  }
  const e = error as { status?: unknown; code?: unknown; message?: unknown };
  if (typeof e?.status === "number" && typeof e?.message === "string") {
    const hint =
      e.status === 401
        ? "The try-on service rejected the API key. Check the server key, or the key you entered, and try again."
        : e.status === 429
          ? "The try-on service is busy right now. Wait a few seconds and try again."
          : e.message;
    return jsonError(hint, e.status >= 400 && e.status < 600 ? e.status : 502);
  }
  return jsonError(
    "Something went wrong starting your preview. Please try again.",
    502,
  );
}

export async function POST(request: Request) {
  const originProblem = requireSameOrigin(request);
  if (originProblem) return originProblem;
  const accessProblem = await requireAccess();
  if (accessProblem) return accessProblem;
  const keyProblem = customKeyProblem(request);
  if (keyProblem) return keyProblem;

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return jsonError("Send the try-on as a form upload with a photo.", 400);
  }

  if (form.get("consent") !== "true") {
    return jsonError(
      "Adult consent is required before any photo is processed.",
      400,
    );
  }
  const requestId = String(form.get("requestId") ?? "");
  if (!REQUEST_ID_PATTERN.test(requestId)) {
    return jsonError("Missing or invalid request id. Reload the page and try again.", 400);
  }

  const mode = String(form.get("mode") ?? "consumer");

  try {
    const clothsy = getClothsy(requestClothsyKey(request));

    // --- Person image -------------------------------------------------------
    const personSource = String(form.get("personSource") ?? "demo");
    let personUpload;
    if (personSource === "upload") {
      const photo = form.get("photo");
      if (!(photo instanceof File)) {
        return jsonError("Choose a photo of yourself, or pick a demo model.", 400);
      }
      const problem = validateImageFile(photo, "Your photo");
      if (problem) return problem;
      personUpload = await clothsy.images.upload(photo, {
        filename: photo.name,
        contentType: photo.type as "image/jpeg" | "image/png",
      });
    } else {
      const model = DEMO_MODELS.find((m) => m.id === String(form.get("personId") ?? ""));
      if (!model) return jsonError("Pick a demo model, or upload your own photo.", 400);
      const own = await loadOwnImage(request, model.imageSrc);
      personUpload = await clothsy.images.upload(own.bytes, {
        filename: own.filename,
        contentType: own.contentType,
      });
    }

    // --- Garment image + title ---------------------------------------------
    let garmentUpload;
    let title: string;
    if (mode === "retailer") {
      const garmentFile = form.get("garmentFile");
      if (!(garmentFile instanceof File)) {
        return jsonError("Retailers: upload one garment photo (flat lay or on a hanger).", 400);
      }
      const problem = validateImageFile(garmentFile, "The garment photo");
      if (problem) return problem;
      title = String(form.get("garmentTitle") ?? "").trim().slice(0, 120);
      if (!title) {
        return jsonError("Give the garment a short name, like “Rust linen shirt”.", 400);
      }
      garmentUpload = await clothsy.images.upload(garmentFile, {
        filename: garmentFile.name,
        contentType: garmentFile.type as "image/jpeg" | "image/png",
      });
    } else {
      // Outfit building: a single piece in one call, or a top + bottom in
      // two chained calls server-side (top first, then the bottom on the
      // intermediate result), returned to the browser as one request.
      // Image uploads are free; each create spends one credit.
      let garmentIds: string[] = [];
      const rawIds = form.get("garmentIds");
      if (typeof rawIds === "string" && rawIds.trim()) {
        try {
          const parsed: unknown = JSON.parse(rawIds);
          if (!Array.isArray(parsed) || parsed.some((v) => typeof v !== "string")) {
            throw new Error("invalid garmentIds");
          }
          garmentIds = parsed;
        } catch {
          return jsonError("Choose a garment from the catalog.", 400);
        }
      } else {
        const single = String(form.get("garmentId") ?? "");
        if (single) garmentIds = [single];
      }
      if (garmentIds.length === 0 || garmentIds.length > 2) {
        return jsonError("Choose one garment, or a top with a bottom.", 400);
      }
      const chosen = garmentIds
        .map((id) => GARMENTS.find((g) => g.id === id))
        .filter((g): g is Garment => !!g);
      if (chosen.length !== garmentIds.length) {
        return jsonError("Choose a garment from the catalog.", 400);
      }
      if (chosen.some((g) => g.kind === "footwear")) {
        return jsonError(
          "Footwear is shown as a style pairing and is not sent to virtual try-on. Choose a garment.",
          400,
        );
      }
      const slots = chosen.map((g) => g.slot);
      const comboOk =
        slots.length === 1 || (slots.includes("top") && slots.includes("bottom"));
      if (!comboOk) {
        return jsonError("Choose one top and one bottom, or a single dress.", 400);
      }
      if (chosen.length === 2) {
        // Sequential chaining: the API references ONE garment image per
        // request (a side-by-side collage is ignored), so apply the top,
        // wait for its result, then apply the bottom on that image.
        const [first, second] = chosen;
        const top = first.slot === "top" ? first : second;
        const bottom = first.slot === "top" ? second : first;

        const topOwn = await loadOwnImage(request, top.imageSrc);
        const topUpload = await clothsy.images.upload(topOwn.bytes, {
          filename: topOwn.filename,
          contentType: topOwn.contentType,
        });
        const stageOne = await clothsy.tryons.create({
          person: { imageId: personUpload.id },
          garment: { imageId: topUpload.id },
          title: top.apiTitle,
          consent: true,
          idempotencyKey: requestId,
        });

        let intermediate: CompletedTryOn;
        try {
          intermediate = await clothsy.tryons.waitFor(stageOne.id, {
            timeoutMs: 120_000,
            intervalMs: 2500,
          });
        } catch (waitError) {
          if (waitError instanceof Error && waitError.name === "TryOnTimeoutError") {
            return jsonError("This is taking longer than expected. Please try again in a moment.", 504);
          }
          if (waitError instanceof Error && waitError.name === "TryOnFailedError") {
            return jsonError(
              "We couldn't generate that preview from these photos. Try a clearer front-facing photo — failed previews aren't charged.",
              502,
            );
          }
          throw waitError;
        }

        const midResponse = await fetch(intermediate.resultUrl, {
          signal: AbortSignal.timeout(30_000),
        });
        if (!midResponse.ok) {
          return jsonError(
            "We couldn't generate that preview from these photos. Try a clearer front-facing photo — failed previews aren't charged.",
            502,
          );
        }
        const midType = midResponse.headers.get("content-type") ?? "";
        const midFile = new File([await midResponse.arrayBuffer()], "outfit-intermediate.jpg", {
          type: midType.startsWith("image/") ? midType : "image/jpeg",
        });
        const midUpload = await clothsy.images.upload(midFile, {
          filename: midFile.name,
          contentType: midFile.type as "image/jpeg" | "image/png",
        });
        const bottomOwn = await loadOwnImage(request, bottom.imageSrc);
        const bottomUpload = await clothsy.images.upload(bottomOwn.bytes, {
          filename: bottomOwn.filename,
          contentType: bottomOwn.contentType,
        });
        const combinedTitle = `${top.name} (${top.colourName}) with ${bottom.name} (${bottom.colourName}), full seated outfit`.slice(0, 120);
        const stageTwo = await clothsy.tryons.create({
          person: { imageId: midUpload.id },
          garment: { imageId: bottomUpload.id },
          title: combinedTitle,
          consent: true,
          idempotencyKey: `${requestId}-2`,
        });
        return NextResponse.json(
          { id: stageTwo.id, status: stageTwo.status },
          { status: 202 },
        );
      } else {
        const garment = chosen[0];
        title = garment.apiTitle;
        const own = await loadOwnImage(request, garment.imageSrc);
        garmentUpload = await clothsy.images.upload(own.bytes, {
          filename: own.filename,
          contentType: own.contentType,
        });
      }
    }

    // --- Create (async). The browser polls GET /api/tryon?id=… --------------
    const created = await clothsy.tryons.create({
      person: { imageId: personUpload.id },
      garment: { imageId: garmentUpload.id },
      title,
      consent: true,
      idempotencyKey: requestId,
    });
    return NextResponse.json(
      { id: created.id, status: created.status },
      { status: 202 },
    );
  } catch (error) {
    return describeError(error);
  }
}

export async function GET(request: Request) {
  const accessProblem = await requireAccess();
  if (accessProblem) return accessProblem;
  const keyProblem = customKeyProblem(request);
  if (keyProblem) return keyProblem;

  const id = new URL(request.url).searchParams.get("id") ?? "";
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(id)) {
    return jsonError("Missing try-on id.", 400);
  }
  try {
    const clothsy = getClothsy(requestClothsyKey(request));
    const tryon = await clothsy.tryons.retrieve(id);
    return NextResponse.json({
      id: tryon.id,
      status: tryon.status,
      resultUrl: tryon.resultUrl,
      message: tryon.message ?? null,
    });
  } catch (error) {
    return describeError(error);
  }
}
