import Image from "next/image";
import { redirect } from "next/navigation";
import { adminSignInOptions, isAdmin } from "@/lib/admin/auth";
import { GoogleButton } from "@/components/account/GoogleButton";
import { LoginForm } from "./LoginForm";

export const metadata = { title: "Sign in" };

const ERRORS: Record<string, string> = {
  not_on_team: "This Google account isn't on the dashboard team. Ask the store owner to add your email in Store settings → Team access.",
  google_cancelled: "Google sign-in was cancelled.",
  google_expired: "That sign-in link expired — please try again.",
  google_failed: "Google sign-in didn't work. Please try again.",
  google_off: "Google sign-in isn't set up yet (GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET).",
};

export default async function AdminLogin({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (await isAdmin()) redirect("/admin");
  const [{ error }, opts] = await Promise.all([searchParams, adminSignInOptions()]);
  return (
    <div className="grid min-h-dvh place-items-center p-6">
      <div className="w-full max-w-sm rounded-3xl border border-line bg-white p-8 shadow-sm">
        <div className="mb-6 flex items-center gap-3">
          <Image src="/brand/eds-mark.png" alt="" width={40} height={40} />
          <div className="leading-tight">
            <p className="font-display text-lg font-bold text-navy">EDS Dashboard</p>
            <p className="text-sm text-muted">{opts.google ? "Sign in with your Google account" : "Enter the dashboard password"}</p>
          </div>
        </div>
        {opts.google && <GoogleButton flow="admin" label="Sign in with Google" />}
        {error && ERRORS[error] && <p role="alert" className="mt-4 rounded-xl bg-danger/10 p-3 text-sm text-danger">{ERRORS[error]}</p>}
        {opts.password && (
          <div className={opts.google ? "mt-6 border-t border-line pt-5" : ""}>
            {opts.google && (
              <p className="mb-3 text-xs text-muted">
                First time? Sign in with the password, then add your Gmail in <strong>Store settings → Team access</strong>. After that the password is switched off and only Google sign-in works.
              </p>
            )}
            <LoginForm />
          </div>
        )}
      </div>
    </div>
  );
}
