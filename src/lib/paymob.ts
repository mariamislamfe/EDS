import "server-only";
import { SITE_URL } from "@/lib/env";

/**
 * Paymob (Egypt), hosted "Unified Checkout": the customer types card details on Paymob's page, never here.
 * Which methods appear there (cards, wallets, Apple Pay) follows PAYMOB_INTEGRATION_IDS.
 */
const env = process.env;
export const PAYMOB = {
  secretKey: env.PAYMOB_SECRET_KEY ?? "", publicKey: env.PAYMOB_PUBLIC_KEY ?? "", hmac: env.PAYMOB_HMAC_SECRET ?? "",
  integrations: (env.PAYMOB_INTEGRATION_IDS ?? "").split(",").map((s) => Number(s.trim())).filter((n) => Number.isInteger(n) && n > 0),
  api: (env.PAYMOB_BASE_URL || "https://accept.paymob.com").replace(/\/$/, ""),
  checkout: (env.PAYMOB_CHECKOUT_URL || "https://eg.checkout.paymob.com").replace(/\/$/, ""),
};
export const paymobReady = Boolean(PAYMOB.secretKey && PAYMOB.publicKey && PAYMOB.hmac && PAYMOB.integrations.length);

export async function createCheckout(p: { paymentId: string; amount: number; label: string; name: string; phone: string; email: string | null; city: string; address: string }): Promise<string> {
  const cents = Math.round(p.amount * 100);
  const [first, ...rest] = p.name.trim().split(/\s+/);
  const res = await fetch(`${PAYMOB.api}/v1/intention/`, {
    method: "POST", signal: AbortSignal.timeout(15_000), cache: "no-store",
    headers: { "Content-Type": "application/json", Authorization: `Token ${PAYMOB.secretKey}` },
    body: JSON.stringify({
      amount: cents, currency: "EGP", payment_methods: PAYMOB.integrations,
      items: [{ name: p.label.slice(0, 50), amount: cents, description: p.label.slice(0, 100), quantity: 1 }],
      billing_data: {
        first_name: first, last_name: rest.join(" ") || first, phone_number: `+20${p.phone.replace(/\D/g, "").slice(-10)}`, email: p.email || "NA",
        country: "EGY", city: p.city, street: p.address.slice(0, 100), state: "NA", apartment: "NA", floor: "NA", building: "NA",
      },
      special_reference: p.paymentId,
      notification_url: `${SITE_URL}/api/paymob/webhook`,
      redirection_url: `${SITE_URL}/api/paymob/return/${p.paymentId}`,
    }),
  });
  const data = (await res.json().catch(() => null)) as { client_secret?: string } | null;
  if (!res.ok || !data?.client_secret) throw new Error(`Paymob refused the payment (${res.status})`);
  return `${PAYMOB.checkout}/?publicKey=${encodeURIComponent(PAYMOB.publicKey)}&clientSecret=${encodeURIComponent(data.client_secret)}`;
}
