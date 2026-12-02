import { NextResponse, type NextRequest } from "next/server";
import { beginGoogleSignIn, googleConfigured, OAUTH_COOKIE, safeNext, type GoogleFlow } from "@/lib/google";

/** GET /api/auth/google?for=admin|customer&next=/path — sends the visitor to Google's account picker. */
export async function GET(req: NextRequest) {
  const flow: GoogleFlow = req.nextUrl.searchParams.get("for") === "admin" ? "admin" : "customer";
  const home = flow === "admin" ? "/admin/login" : "/account";
  if (!googleConfigured) return NextResponse.redirect(new URL(`${home}?error=google_off`, req.nextUrl.origin));
  const next = safeNext(req.nextUrl.searchParams.get("next"), flow === "admin" ? "/admin" : "/account");
  const { url, state, verifier } = beginGoogleSignIn(req.nextUrl.origin);
  const res = NextResponse.redirect(url);
  res.cookies.set(OAUTH_COOKIE, JSON.stringify({ state, verifier, flow, next }), {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/api/auth/google", maxAge: 600,
  });
  return res;
}
