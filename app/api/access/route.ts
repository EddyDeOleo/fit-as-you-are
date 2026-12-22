import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  ACCESS_COOKIE,
  ACCESS_COOKIE_VALUE,
  accessCodeMatches,
  expectedAccessCode,
  isAccessCookieValid,
} from "@/lib/access-server";

export async function GET() {
  if (!expectedAccessCode()) {
    return NextResponse.json(
      { unlocked: false, configured: false },
      { status: 503 },
    );
  }
  const store = await cookies();
  return NextResponse.json({
    unlocked: isAccessCookieValid(store.get(ACCESS_COOKIE)?.value),
    configured: true,
  });
}

export async function POST(request: Request) {
  if (!expectedAccessCode()) {
    return NextResponse.json(
      { unlocked: false, error: "Judge access is not configured on the server yet." },
      { status: 503 },
    );
  }
  let code = "";
  try {
    const body = (await request.json()) as { code?: unknown };
    code = typeof body.code === "string" ? body.code : "";
  } catch {
    return NextResponse.json(
      { unlocked: false, error: "Send the access code as JSON: {\"code\":\"…\"}." },
      { status: 400 },
    );
  }
  if (!accessCodeMatches(code)) {
    return NextResponse.json(
      { unlocked: false, error: "That code doesn't match. Check with the FitAsYouAre team." },
      { status: 401 },
    );
  }
  const response = NextResponse.json({ unlocked: true });
  response.cookies.set(ACCESS_COOKIE, ACCESS_COOKIE_VALUE, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
    secure: process.env.NODE_ENV === "production",
  });
  return response;
}
