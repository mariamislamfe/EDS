"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { requestPhoneCode, signUpWithPhone, verifyMyPhone } from "@/app/account-actions";

/** Number → WhatsApp code. The "send again" button waits a minute, like the server does. */
function useCode() {
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [wait, setWait] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((n) => n - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);
  const send = (phone: string) => { setError(null); start(async () => {
    const r = await requestPhoneCode({ phone });
    if (r.ok) { setSentTo(phone); setWait(60); } else setError(r.error);
  }); };
  return { sentTo, setSentTo, wait, error, setError, pending, start, send };
}

const PhoneInput = ({ id, value, onChange, disabled }: { id: string; value: string; onChange: (v: string) => void; disabled?: boolean }) => (
  <div><label className="label" htmlFor={id}>Mobile number (WhatsApp)</label>
    <input id={id} className="field" type="tel" dir="ltr" inputMode="tel" autoComplete="tel" placeholder="01xxxxxxxxx" maxLength={20} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} /></div>
);
function CodeInput({ id, value, onChange, to, wait, pending, onResend, onChangeNumber }: { id: string; value: string; onChange: (v: string) => void; to: string; wait: number; pending: boolean; onResend: () => void; onChangeNumber: () => void }) {
  return (
    <div>
      <label className="label" htmlFor={id}>Code from WhatsApp</label>
      <input id={id} className="field tracking-[0.4em]" dir="ltr" inputMode="numeric" autoComplete="one-time-code" maxLength={6} autoFocus value={value} onChange={(e) => onChange(e.target.value.replace(/\D/g, ""))} />
      <p className="mt-1 text-xs text-muted">Sent to <span dir="ltr">{to}</span>. It works for 10 minutes.</p>
      <div className="flex flex-wrap gap-x-5 text-sm">
        <button type="button" className="min-h-11 text-teal-strong underline underline-offset-4 disabled:text-muted disabled:no-underline" disabled={wait > 0 || pending} onClick={onResend}>{wait > 0 ? `Send again in ${wait}s` : "Send again"}</button>
        <button type="button" className="min-h-11 text-teal-strong underline underline-offset-4" onClick={onChangeNumber}>Change the number</button>
      </div>
    </div>
  );
}

export function PhoneSignUp({ next }: { next: string | null }) {
  const router = useRouter();
  const c = useCode();
  const [v, setV] = useState({ name: "", phone: "", password: "", code: "" });
  const set = (k: keyof typeof v) => (x: string) => setV((s) => ({ ...s, [k]: x }));
  return (
    <form className="flex flex-col gap-4" onSubmit={(e) => {
      e.preventDefault();
      if (!c.sentTo) { c.send(v.phone); return; }
      c.setError(null);
      c.start(async () => {
        const r = await signUpWithPhone(v);
        if (!r.ok) { c.setError(r.error); return; }
        if (next) router.push(next); else router.refresh();
      });
    }}>
      <div><label className="label" htmlFor="s-name">Full name</label><input id="s-name" className="field" autoComplete="name" required minLength={2} maxLength={120} value={v.name} onChange={(e) => set("name")(e.target.value)} /></div>
      <PhoneInput id="s-phone" value={v.phone} onChange={set("phone")} disabled={!!c.sentTo} />
      <div><label className="label" htmlFor="s-pw">Password <span className="font-normal text-muted">(at least 8 characters)</span></label><input id="s-pw" className="field" type="password" dir="ltr" autoComplete="new-password" required minLength={8} maxLength={100} value={v.password} onChange={(e) => set("password")(e.target.value)} /></div>
      {c.sentTo && <CodeInput id="s-code" value={v.code} onChange={set("code")} to={c.sentTo} wait={c.wait} pending={c.pending} onResend={() => c.send(v.phone)} onChangeNumber={() => { c.setSentTo(null); set("code")(""); }} />}
      {c.error && <p role="alert" className="rounded-xl bg-danger/10 p-3 text-sm text-danger">{c.error}</p>}
      <button className="btn btn-primary w-full" disabled={c.pending || (!!c.sentTo && v.code.length !== 6)}>{c.pending ? "Please wait…" : c.sentTo ? "Create my account" : "Send me a code on WhatsApp"}</button>
    </form>
  );
}

/** For accounts whose number was never confirmed. Not a <form>: it also sits inside the checkout form. */
export function VerifyPhone({ phone }: { phone: string | null }) {
  const router = useRouter();
  const c = useCode();
  const [number, setNumber] = useState(phone ?? "");
  const [code, setCode] = useState("");
  const go = () => c.sentTo
    ? c.start(async () => { c.setError(null); const r = await verifyMyPhone({ phone: number, code }); if (r.ok) router.refresh(); else c.setError(r.error); })
    : c.send(number);
  return (
    <section aria-label="Confirm your mobile number" className="rounded-[1.5rem] border border-teal/50 bg-mist/50 p-5" onKeyDown={(e) => { if (e.key === "Enter" && (e.target as HTMLElement).tagName === "INPUT") { e.preventDefault(); if (!c.pending) go(); } }}>
      <p className="font-medium text-navy">Confirm your mobile number</p>
      <p className="mb-4 text-sm text-muted">We&apos;ll send a code on WhatsApp, so your account and orders stay yours.</p>
      <div className="flex flex-col gap-3">
        <PhoneInput id="v-phone" value={number} onChange={setNumber} disabled={!!c.sentTo} />
        {c.sentTo && <CodeInput id="v-code" value={code} onChange={setCode} to={c.sentTo} wait={c.wait} pending={c.pending} onResend={() => c.send(number)} onChangeNumber={() => { c.setSentTo(null); setCode(""); }} />}
        {c.error && <p role="alert" className="rounded-xl bg-danger/10 p-3 text-sm text-danger">{c.error}</p>}
        <button type="button" className="btn btn-primary btn-sm w-fit" disabled={c.pending || (!!c.sentTo && code.length !== 6)} onClick={go}>{c.pending ? "Please wait…" : c.sentTo ? "Confirm" : "Send me a code"}</button>
      </div>
    </section>
  );
}
