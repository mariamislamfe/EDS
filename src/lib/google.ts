import "server-only";
import { createHash, randomBytes } from "node:crypto";

/**
 * "Sign in with Google" (OAuth 2.0 authorization code flow with PKCE), used by the
 * dashboard and by customer accounts. No library: two redirects and two fetches.
 *
 * Setup: Google Cloud Console → APIs & Services → Credentials → OAuth client ID (Web application).
 * Authorised redirect URI: <site>/api/auth/google/callback (add http://localhost:3000/... for local work).
 * Then set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET (server-only, never NEXT_PUBLIC_).
 */
export const googleConfigured = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

export type GoogleFlow = "admin" | "customer";
export type GoogleUser = { sub: string; email: string; name: string; picture: string | null };

export const OAUTH_COOKIE = "eds_oauth";

const b64url = (buf: Buffer) => buf.toString("base64url");

/** Start: returns Google's consent URL and the values to keep in a short-lived cookie. */
export function beginGoogleSignIn(origin: string) {
  const state = b64url(randomBytes(24));
  const verifier = b64url(randomBytes(48));
  const challenge = b64url(createHash("sha256").update(verifier).digest());
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!,
    redirect_uri: `${origin}/api/auth/google/callback`,
    response_type: "code",
    scope: "openid email profile",
    state,
    code_challenge: challenge,
    code_challenge_method: "S256",
    prompt: "select_account",
  }).toString();
  return { url: url.toString(), state, verifier };
}

/** Finish: trade the code for a token and read the verified Google profile. Null on any failure. */
export async function finishGoogleSignIn(origin: string, code: string, verifier: string): Promise<GoogleUser | null> {
  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code, code_verifier: verifier, grant_type: "authorization_code",
        client_id: process.env.GOOGLE_CLIENT_ID!, client_secret: process.env.GOOGLE_CLIENT_SECRET!,
        redirect_uri: `${origin}/api/auth/google/callback`,
      }),
      cache: "no-store",
    });
    if (!tokenRes.ok) { console.error("[google] token exchange failed", tokenRes.status, await tokenRes.text()); return null; }
    const { access_token } = (await tokenRes.json()) as { access_token?: string };
    if (!access_token) return null;
    // read straight from Google over TLS with our own token, so the profile can be trusted
    const meRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", { headers: { authorization: `Bearer ${access_token}` }, cache: "no-store" });
    if (!meRes.ok) return null;
    const me = (await meRes.json()) as { sub?: string; email?: string; email_verified?: boolean; name?: string; picture?: string };
    if (!me.sub || !me.email || me.email_verified !== true) return null;
    return { sub: me.sub, email: me.email.toLowerCase(), name: (me.name || me.email.split("@")[0]).slice(0, 120), picture: me.picture ?? null };
  } catch (e) {
    console.error("[google] sign-in failed", e);
    return null;
  }
}

/** Only same-site paths may be used as the "come back to" page. */
export const safeNext = (next: string | null | undefined, fallback: string) =>
  next && /^\/(?!\/)[a-z0-9/_?=&.-]*$/i.test(next) ? next : fallback;
