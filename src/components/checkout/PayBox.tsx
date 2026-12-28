"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { startPayment } from "@/app/payment-actions";
import { formatPrice } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const CHECKS = 5; // every 3 seconds

/** What was paid and what is left on an order, with the buttons to pay it. The numbers come from the server. */
export function PayBox({ id, token, total, paid, deposit, online, cod, last, returned, instructions, closed }: {
  id: string; token: string; total: number; paid: number; deposit: number; online: boolean; cod: boolean; last: string | null; returned: boolean; instructions: string; closed: boolean;
}) {
  const router = useRouter();
  const rest = Math.max(0, total - paid), due = Math.min(rest, Math.max(0, deposit - paid));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [checks, setChecks] = useState(0);
  const lock = useRef(false);
  const waiting = returned && last === "pending" && !closed;

  // back from Paymob: its confirmation can arrive a few seconds after the customer does
  useEffect(() => {
    if (!waiting || checks >= CHECKS) return;
    const timer = setTimeout(() => { setChecks((n) => n + 1); router.refresh(); }, 3000);
    return () => clearTimeout(timer);
  }, [waiting, checks, router]);
  // coming back with the browser's Back button restores the page as it was left: let them press again
  useEffect(() => {
    const again = () => { lock.current = false; setBusy(false); };
    window.addEventListener("pageshow", again);
    return () => window.removeEventListener("pageshow", again);
  }, []);

  const pay = async (what: "due" | "rest") => {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError(null);
    const r = await startPayment({ id, token, what }).catch(() => ({ ok: false as const, error: "The connection dropped. Please try again." }));
    if (r.ok) { window.location.assign(r.url); return; }
    lock.current = false; setBusy(false); setError(r.error);
    router.refresh();
  };

  return (
    <section aria-label="Payment" className="mb-10 max-w-2xl rounded-[1.75rem] border border-line bg-white p-6">
      <div role="status">
        {!closed && (waiting ? (
          <p className="mb-4 rounded-2xl bg-mist p-4 text-navy">{checks < CHECKS ? "We're checking your payment. This takes a few seconds…" : "No payment has reached us. If you left the payment page, you can pay now. If money was taken, please call us before paying again."}</p>
        ) : last === "failed" && rest > 0 ? (
          <p className="mb-4 rounded-2xl bg-danger/10 p-4 text-danger">The last payment didn&apos;t go through and nothing was added to your order. You can try again.</p>
        ) : due > 0 ? (
          <p className="mb-4 rounded-2xl bg-mist p-4 text-navy">Your order is saved. Pay <strong className="tabular-nums">{formatPrice(due, "en")}</strong> to confirm it.</p>
        ) : paid > 0 ? <p className="mb-4 rounded-2xl bg-success/10 p-4 text-success">{rest > 0 ? "Payment received. Thank you, we will start on your order." : "This order is fully paid. Thank you."}</p> : null)}
      </div>
      <dl className="grid grid-cols-3 gap-3 text-sm">
        {([["Total", total], ["Paid", paid], ["Remaining", rest]] as const).map(([label, n]) => (
          <div key={label}><dt className="text-muted">{label}</dt><dd className={cn("mt-0.5 text-base font-semibold tabular-nums text-navy sm:text-lg", label === "Paid" && paid > 0 && "text-success")}>{formatPrice(n, "en")}</dd></div>
        ))}
      </dl>
      {!closed && cod && rest > 0 && <p className="mt-3 text-sm text-muted">{due > 0 ? `After that, ${formatPrice(rest - due, "en")} stays to pay in cash when your order arrives.` : `You pay ${formatPrice(rest, "en")} in cash when your order arrives.`}</p>}
      {!closed && due > 0 && !online && <p className="mt-3 whitespace-pre-line text-sm text-ink">{instructions || "We'll contact you to arrange this payment."}</p>}
      {!closed && online && rest > 0 && !(waiting && checks < CHECKS) && (
        <div className="mt-5 flex flex-wrap gap-3">
          {due > 0 && <button type="button" className="btn btn-primary" disabled={busy} onClick={() => pay("due")}>{busy ? "Opening payment…" : `${last === "failed" ? "Try again: pay" : "Pay"} ${formatPrice(due, "en")}`}</button>}
          {due < rest && <button type="button" className={cn("btn", due > 0 ? "btn-ghost" : "btn-primary")} disabled={busy} onClick={() => pay("rest")}>Pay all {formatPrice(rest, "en")} online</button>}
        </div>
      )}
      {error && <p role="alert" className="mt-4 rounded-xl bg-danger/10 p-3 text-sm text-danger">{error}</p>}
      {!closed && online && rest > 0 && <p className="mt-3 text-xs text-muted">Payments open on Paymob&apos;s secure page. Card details are never entered or stored on this site.</p>}
    </section>
  );
}
