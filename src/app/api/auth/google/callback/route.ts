import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { finishGoogleSignIn, OAUTH_COOKIE, safeNext, type GoogleFlow } from "@/lib/google";
import { signInAdminWithGoogle } from "@/lib/admin/auth";
import { signInCustomerWithGoogle } from "@/lib/customer/auth";

/** Google sends the visitor back here with ?code&state. */
export async function GET(req: NextRequest) {
  const origin = req.nextUrl.origin;
  let saved: { state: string; verifier: string; flow: GoogleFlow; next: string } | null = null;
  try { saved = JSON.parse(req.cookies.get(OAUTH_COOKIE)?.value ?? "null"); } catch { saved = null; }
  const flow: GoogleFlow = saved?.flow === "admin" ? "admin" : "customer";
  const fail = (code: string) => {
    const res = NextResponse.redirect(new URL(`${flow === "admin" ? "/admin/login" : "/account"}?error=${code}`, origin));
    res.cookies.delete({ name: OAUTH_COOKIE, path: "/api/auth/google" });
    return res;
  };

  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state") ?? "";
  if (req.nextUrl.searchParams.get("error") || !code) return fail("google_cancelled");
  // the state must match the one we set, or this is a forged / replayed callback
  if (!saved || saved.state.length !== state.length || !timingSafeEqual(Buffer.from(saved.state), Buffer.from(state))) return fail("google_expired");

  const user = await finishGoogleSignIn(origin, code, saved.verifier);
  if (!user) return fail("google_failed");

  if (flow === "admin") {
    if (!(await signInAdminWithGoogle(user.email))) return fail("not_on_team");
  } else {
    await signInCustomerWithGoogle(user);
  }
  const res = NextResponse.redirect(new URL(safeNext(saved.next, flow === "admin" ? "/admin" : "/account"), origin));
  res.cookies.delete({ name: OAUTH_COOKIE, path: "/api/auth/google" });
  return res;
}
