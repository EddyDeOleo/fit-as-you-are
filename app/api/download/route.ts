import { readFile, stat } from "node:fs/promises";
import { isIP } from "node:net";
import path from "node:path";
import { NextResponse } from "next/server";

const MAX_BYTES = 25 * 1024 * 1024;

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

/** Loopback / private-network hosts must never be proxied to. */
function isPrivateHostname(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".local")) return true;
  const version = isIP(host);
  if (version === 4) {
    const [a, b] = host.split(".").map(Number);
    return (
      a === 127 ||
      a === 10 ||
      a === 0 ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 169 && b === 254)
    );
  }
  if (version === 6) {
    return host === "::1" || host.startsWith("fe80:") || host.startsWith("fc") || host.startsWith("fd");
  }
  return false;
}

/** Accept only clean site-relative paths (e.g. /demo/hero-after.jpg). */
function localPublicPath(urlParam: string): string | null {
  if (!urlParam.startsWith("/") || urlParam.startsWith("//") || urlParam.includes("\\")) {
    return null;
  }
  let decoded: string;
  try {
    decoded = decodeURIComponent(urlParam);
  } catch {
    return null;
  }
  if (
    decoded.includes("..") ||
    decoded.includes("\\") ||
    decoded.includes("\0") ||
    !/^\/[A-Za-z0-9._\-/]+$/.test(decoded)
  ) {
    return null;
  }
  return decoded;
}

function sanitizeFilename(raw: string | null): string {
  const base = (raw ?? "").split(/[\\/]/).pop() ?? "";
  const cleaned = base.replace(/[^A-Za-z0-9._-]/g, "").replace(/^\.+/, "");
  const stem = cleaned.replace(/\.(jpe?g|png|webp)$/i, "");
  return `${stem || "fitasyouare-look"}.jpg`;
}

function downloadHeaders(filename: string, contentType: string) {
  return {
    "Content-Disposition": `attachment; filename="${filename}"`,
    "Cache-Control": "no-store",
    "Content-Type": contentType,
    "X-Content-Type-Options": "nosniff",
  };
}

const LOCAL_TYPES: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
};

/**
 * Download proxy: fetches a generated look server-side (bypassing browser
 * CORS on the remote Clothsy CDN) and streams it back as an attachment.
 * Only https URLs on public hosts and site-relative /demo-style paths in
 * /public are accepted, so this can't be used as an open or local proxy.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const urlParam = searchParams.get("url") ?? "";
  const filename = sanitizeFilename(searchParams.get("filename"));
  if (!urlParam) return jsonError("Missing url parameter.", 400);

  // Site-relative local asset (e.g. /demo/hero-after.jpg)
  if (urlParam.startsWith("/")) {
    const localPath = localPublicPath(urlParam);
    if (!localPath) return jsonError("Invalid local path.", 400);
    const publicDir = path.join(process.cwd(), "public");
    const filePath = path.join(publicDir, `.${localPath}`);
    if (!filePath.startsWith(publicDir + path.sep)) {
      return jsonError("Invalid local path.", 400);
    }
    try {
      const info = await stat(filePath);
      if (!info.isFile()) return jsonError("Not found.", 404);
      const bytes = await readFile(filePath);
      const contentType = LOCAL_TYPES[path.extname(localPath).toLowerCase()] ?? "image/jpeg";
      return new NextResponse(new Uint8Array(bytes), {
        headers: downloadHeaders(filename, contentType),
      });
    } catch {
      return jsonError("Not found.", 404);
    }
  }

  // Remote image: https only, never loopback/private hosts.
  let target: URL;
  try {
    target = new URL(urlParam);
  } catch {
    return jsonError("Invalid url parameter.", 400);
  }
  if (target.protocol !== "https:") {
    return jsonError("Only https image URLs can be downloaded.", 400);
  }
  if (isPrivateHostname(target.hostname)) {
    return jsonError("That image host is not allowed.", 403);
  }

  let upstream: Response;
  try {
    upstream = await fetch(target, {
      signal: AbortSignal.timeout(30_000),
      headers: { Accept: "image/*" },
    });
  } catch {
    return jsonError("Couldn't fetch that image.", 502);
  }
  if (!upstream.ok) {
    return jsonError("Couldn't fetch that image.", 502);
  }
  const declaredLength = Number(upstream.headers.get("content-length") ?? "");
  if (Number.isFinite(declaredLength) && declaredLength > MAX_BYTES) {
    return jsonError("That image is too large to download.", 413);
  }
  const upstreamType = (upstream.headers.get("content-type") ?? "").split(";")[0].trim();
  const contentType = upstreamType.startsWith("image/") ? upstreamType : "image/jpeg";
  const headers = downloadHeaders(filename, contentType);
  if (!upstream.body) {
    const bytes = await upstream.arrayBuffer();
    return new NextResponse(new Uint8Array(bytes), { headers });
  }
  return new NextResponse(upstream.body, { headers });
}
