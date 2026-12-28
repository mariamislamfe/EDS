"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { changeCustomerPassword, loginCustomer, updateCustomerProfile } from "@/app/account-actions";
import { cn } from "@/lib/utils";
import { GoogleButton } from "./GoogleButton";
import { PhoneSignUp } from "./PhoneCode";

const GOOGLE_ERRORS: Record<string, string> = {
  google_cancelled: "Google sign-in was cancelled.",
  google_expired: "That sign-in link expired — please try again.",
  google_failed: "Google sign-in didn't work. Please try again.",
  google_off: "Google sign-in isn't switched on yet.",
};

/**
 * Sign-in: Google for everyone; the mobile number + password form stays (folded away)
 * for accounts made before Google sign-in, so nobody loses their order history.
 */
export function AuthPanel({ next, google, phone, error }: { next: string | null; google: boolean; phone: boolean; error?: string | null }) {
  const router = useRouter();
  const [v, setV] = useState({ phone: "", password: "" });
  const [formError, setFormError] = useState<string | null>(null);
  const [mode, setMode] = useState<"new" | "in">("new");
  const [pending, start] = useTransition();
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement>) => setV({ ...v, [k]: e.target.value });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    start(async () => {
      const r = await loginCustomer({ phone: v.phone, password: v.password });
      if (!r.ok) { setFormError(r.error); return; }
      if (next) router.push(next); else router.refresh();
    });
  };

  const form = (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div>
        <label className="label" htmlFor="a-phone">Mobile number</label>
        <input id="a-phone" className="field" type="tel" dir="ltr" inputMode="tel" autoComplete="tel" placeholder="01xxxxxxxxx" value={v.phone} onChange={set("phone")} required />
      </div>
      <div>
        <label className="label" htmlFor="a-pw">Password</label>
        <input id="a-pw" className="field" type="password" dir="ltr" autoComplete="current-password" value={v.password} onChange={set("password")} required />
      </div>
      {formError && <p role="alert" className="rounded-xl bg-danger/10 p-3 text-sm text-danger">{formError}</p>}
      <button className="btn btn-primary w-full" disabled={pending}>{pending ? "Please wait…" : "Sign in"}</button>
      <p className="text-center text-xs text-muted">Forgot your password? Message us on WhatsApp and we&apos;ll reset it.</p>
    </form>
  );

  if (phone) return (
    <div className="rounded-[2rem] border border-line bg-white p-6 shadow-[0_40px_80px_-50px_rgb(2_42_82/0.45)] sm:p-8">
      <div className="mb-6 grid grid-cols-2 rounded-full bg-cloud p-1" role="group" aria-label="Account">
        {([["new", "Create account"], ["in", "Sign in"]] as const).map(([k, label]) => (
          <button key={k} type="button" aria-pressed={mode === k} onClick={() => setMode(k)} className={cn("min-h-11 rounded-full text-sm font-medium transition-colors", mode === k ? "bg-navy text-white" : "text-navy")}>{label}</button>
        ))}
      </div>
      {mode === "new" ? <PhoneSignUp next={next} /> : form}
      {google && <div className="mt-6 border-t border-line pt-6"><GoogleButton flow="customer" next={next ?? "/account"} /></div>}
      {error && GOOGLE_ERRORS[error] && <p role="alert" className="mt-4 rounded-xl bg-danger/10 p-3 text-sm text-danger">{GOOGLE_ERRORS[error]}</p>}
    </div>
  );

  return (
    <div className="rounded-[2rem] border border-line bg-white p-6 shadow-[0_40px_80px_-50px_rgb(2_42_82/0.45)] sm:p-8">
      {google ? (
        <>
          <p className="mb-1 font-display text-xl font-semibold text-navy">Sign in or create your account</p>
          <p className="mb-6 text-sm text-muted">One tap with your Google account — no password to remember.</p>
          <GoogleButton flow="customer" next={next ?? "/account"} />
          {error && GOOGLE_ERRORS[error] && <p role="alert" className="mt-4 rounded-xl bg-danger/10 p-3 text-sm text-danger">{GOOGLE_ERRORS[error]}</p>}
          <details className="group mt-6 border-t border-line pt-4">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 text-sm text-muted hover:text-navy">
              Made your account with your mobile number before?
              <span aria-hidden className="transition-transform group-open:rotate-180">⌄</span>
            </summary>
            <div className="pt-3">{form}</div>
          </details>
        </>
      ) : (
        <>
          <p className="mb-6 font-display text-xl font-semibold text-navy">Sign in</p>
          {form}
        </>
      )}
    </div>
  );
}

export function ProfilePanel({ customer, governorates }: {
  customer: { name: string; email: string; governorate_id: string; city: string; address: string };
  governorates: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [v, setV] = useState(customer);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setV({ ...v, [k]: e.target.value });
  return (
    <section className="rounded-[1.5rem] bg-cloud p-6">
      <h2 className="mb-4 text-lg font-semibold">Delivery details</h2>
      <form className="flex flex-col gap-3" onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await updateCustomerProfile(v);
          setMsg(r.ok ? { ok: true, text: "Saved — checkout will use these details." } : { ok: false, text: r.error });
          if (r.ok) router.refresh();
        });
      }}>
        <div><label className="label" htmlFor="p-name">Name</label><input id="p-name" className="field" value={v.name} onChange={set("name")} required /></div>
        <div><label className="label" htmlFor="p-email">Email <span className="font-normal text-muted">(optional)</span></label><input id="p-email" className="field" type="email" dir="ltr" value={v.email} onChange={set("email")} /></div>
        <div>
          <label className="label" htmlFor="p-gov">Governorate</label>
          <select id="p-gov" className="field" value={v.governorate_id} onChange={set("governorate_id")}>
            <option value="">—</option>
            {governorates.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
        </div>
        <div><label className="label" htmlFor="p-city">City / area</label><input id="p-city" className="field" value={v.city} onChange={set("city")} /></div>
        <div><label className="label" htmlFor="p-addr">Address</label><input id="p-addr" className="field" value={v.address} onChange={set("address")} /></div>
        {msg && <p className={cn("text-sm", msg.ok ? "text-success" : "text-danger")}>{msg.text}</p>}
        <button className="btn btn-primary btn-sm w-fit" disabled={pending}>{pending ? "Saving…" : "Save"}</button>
      </form>
    </section>
  );
}

export function PasswordPanel() {
  const [v, setV] = useState({ current: "", next: "" });
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  return (
    <section className="rounded-[1.5rem] border border-line p-6">
      <h2 className="mb-4 text-lg font-semibold">Change password</h2>
      <form className="flex flex-col gap-3" onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await changeCustomerPassword(v);
          setMsg(r.ok ? { ok: true, text: "Password changed. Other devices were signed out." } : { ok: false, text: r.error });
          if (r.ok) setV({ current: "", next: "" });
        });
      }}>
        <input className="field" type="password" dir="ltr" placeholder="Current password" aria-label="Current password" autoComplete="current-password" value={v.current} onChange={(e) => setV({ ...v, current: e.target.value })} required />
        <input className="field" type="password" dir="ltr" placeholder="New password" aria-label="New password" autoComplete="new-password" minLength={6} value={v.next} onChange={(e) => setV({ ...v, next: e.target.value })} required />
        {msg && <p className={cn("text-sm", msg.ok ? "text-success" : "text-danger")}>{msg.text}</p>}
        <button className="btn btn-ghost btn-sm w-fit" disabled={pending}>{pending ? "Saving…" : "Update password"}</button>
      </form>
    </section>
  );
}
