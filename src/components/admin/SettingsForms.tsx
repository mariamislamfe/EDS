"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { saveSetting } from "@/lib/admin/catalog-actions";
import { saveTeam, updateAdminPassword } from "@/lib/admin/session-actions";
import type { DepositSettings, FirstOrderOffer, PaymentMethod, StoreSettings } from "@/lib/types";
import type { DentistsPageSettings } from "@/lib/catalog";
import { Card, Field, ImageInput, Toggle, useToast } from "./ui";

function useSaver(key: string) {
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();
  const save = (value: unknown) => start(async () => {
    const r = await saveSetting(key, value);
    if (r.ok) { toast("Saved — the storefront is updated"); router.refresh(); }
    else toast(r.error === "forbidden" ? "Your session expired — sign in again" : r.error, "error");
  });
  return { pending, save };
}

const SaveBtn = ({ pending }: { pending: boolean }) => <button className="btn btn-primary btn-sm w-fit" disabled={pending}>{pending ? "Saving…" : "Save"}</button>;

export function HeroForm({ value }: { value: { title_en?: string; title_ar?: string; subtitle_en?: string; subtitle_ar?: string; student_image?: string | null; dentist_image?: string | null; clinic_image?: string | null; happy_clients?: number | null; rating?: number | null } }) {
  const [v, setV] = useState({ title_en: "", title_ar: "", subtitle_en: "", subtitle_ar: "", student_image: null as string | null, dentist_image: null as string | null, clinic_image: null as string | null, happy_clients: null as number | null, rating: null as number | null, ...value });
  const { pending, save } = useSaver("home_hero");
  return (
    <Card title="Homepage hero & the “Choose Your Journey” photos">
      <form className="grid gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); save(v); }}>
        <Field label="Headline (English)"><input className="field" value={v.title_en} onChange={(e) => setV({ ...v, title_en: e.target.value })} /></Field>
        <Field label="Headline (Arabic)"><input className="field" dir="rtl" value={v.title_ar} onChange={(e) => setV({ ...v, title_ar: e.target.value })} /></Field>
        <Field label="Supporting text (English)"><textarea className="field min-h-20" value={v.subtitle_en} onChange={(e) => setV({ ...v, subtitle_en: e.target.value })} /></Field>
        <Field label="Supporting text (Arabic)"><textarea className="field min-h-20" dir="rtl" value={v.subtitle_ar} onChange={(e) => setV({ ...v, subtitle_ar: e.target.value })} /></Field>
        <Field label="“Students” photo" help="Background of the Students card on the homepage and of the Students page. Landscape, light background. Empty = the built-in photo."><ImageInput value={v.student_image} onChange={(x) => setV({ ...v, student_image: x })} folder="content" /></Field>
        <Field label="“Dentists” photo" help="Background of the Dentists card on the homepage and of the Dentists page. Landscape. Empty = the built-in photo."><ImageInput value={v.dentist_image} onChange={(x) => setV({ ...v, dentist_image: x })} folder="content" /></Field>
        <Field label="“Setting up a clinic?” strip photo" help="Landscape (4:3). Empty = the built-in photo."><ImageInput value={v.clinic_image} onChange={(x) => setV({ ...v, clinic_image: x })} folder="content" /></Field>
        <p className="text-xs text-muted sm:col-span-2">The storefront is English-only: the English headline and text are shown. The last word of the headline is highlighted in blue (e.g. “Precision Starts <strong>Here.</strong>”). The hero photo: add one or more under Banners → “Homepage hero slideshow” (several = they rotate); empty = the built-in instruments photo. The Students / Dentists / clinic photos are the three “Choose Your Journey” cards.</p>
        <SaveBtn pending={pending} />
      </form>
    </Card>
  );
}

const SECTIONS: [string, string][] = [
  ["categories", "Shop by Category"], ["promo", "Offers banner"], ["best_sellers", "Best Sellers"],
  ["why", "Why EDS?"], ["brands", "Moving brands strip"], ["testimonials", "Trusted by Thousands (handover photos)"],
];

export function SectionsForm({ value }: { value: Record<string, boolean> }) {
  const [v, setV] = useState<Record<string, boolean>>(Object.fromEntries(SECTIONS.map(([k]) => [k, value[k] !== false])));
  const { pending, save } = useSaver("home_sections");
  return (
    <Card title="Homepage sections">
      <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); save(v); }}>
        <p className="text-sm text-muted">Sections with no content (e.g. no bundles or no testimonials yet) hide themselves automatically.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {SECTIONS.map(([k, label]) => <Toggle key={k} checked={v[k]} onChange={(x) => setV({ ...v, [k]: x })} label={label} />)}
        </div>
        <SaveBtn pending={pending} />
      </form>
    </Card>
  );
}

const OFFER_TEXT = {
  percent: { title_en: "10% off your first order", text_en: "Create your free account and the discount is added to your first order automatically." },
  free_shipping: { title_en: "Free shipping on your first order", text_en: "Create your free account and your first order ships free." },
};

export function FirstOrderForm({ value }: { value: FirstOrderOffer }) {
  const [v, setV] = useState(value);
  const { pending, save } = useSaver("first_order_offer");
  // switching the offer also switches the suggested text, unless it was rewritten
  const pickKind = (kind: FirstOrderOffer["kind"]) => {
    const was = OFFER_TEXT[v.kind];
    setV({ ...v, kind, title_en: v.title_en === was.title_en ? OFFER_TEXT[kind].title_en : v.title_en, text_en: v.text_en === was.text_en ? OFFER_TEXT[kind].text_en : v.text_en });
  };
  return (
    <Card title="First-order offer (popup)">
      <form className="grid gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); save(v); }}>
        <div className="sm:col-span-2"><Toggle checked={v.enabled} onChange={(x) => setV({ ...v, enabled: x })} label="Give new customers this offer"
          help="A popup invites new visitors to create an account. The offer is then applied by itself to that account's first order, once. It is not added on top of a coupon: the bigger discount is used." /></div>
        <Field label="Offer">
          <select className="field" value={v.kind} onChange={(e) => pickKind(e.target.value as FirstOrderOffer["kind"])}>
            <option value="percent">Discount on the first order</option><option value="free_shipping">Free shipping on the first order</option>
          </select>
        </Field>
        {v.kind === "percent" ? <Field label="Discount (%)"><input className="field" type="number" min={1} max={50} value={v.percent} onChange={(e) => setV({ ...v, percent: Number(e.target.value) })} /></Field> : <span />}
        <Field label="Headline"><input className="field" maxLength={80} value={v.title_en} onChange={(e) => setV({ ...v, title_en: e.target.value })} /></Field>
        <Field label="Button"><input className="field" maxLength={40} value={v.button_en} onChange={(e) => setV({ ...v, button_en: e.target.value })} /></Field>
        <Field label="Short text"><textarea className="field min-h-20" maxLength={200} value={v.text_en} onChange={(e) => setV({ ...v, text_en: e.target.value })} /></Field>
        <Field label="Photo" help="Empty = the built-in instruments photo."><ImageInput value={v.image_url} onChange={(x) => setV({ ...v, image_url: x })} folder="content" /></Field>
        <SaveBtn pending={pending} />
      </form>
    </Card>
  );
}

export function StoreForm({ value }: { value: StoreSettings }) {
  const [v, setV] = useState(value);
  const { pending, save } = useSaver("store");
  const f = (k: keyof StoreSettings, label: string, opts: { dir?: "rtl" | "ltr"; help?: string } = {}) => (
    <Field label={label} help={opts.help}><input className="field" dir={opts.dir} value={(v[k] as string) ?? ""} onChange={(e) => setV({ ...v, [k]: e.target.value })} /></Field>
  );
  return (
    <Card title="Store & contact details">
      <form className="grid gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); save(v); }}>
        {f("name_en", "Store name (English)")}{f("name_ar", "Store name (Arabic)", { dir: "rtl" })}
        {f("phone", "Phone", { dir: "ltr" })}{f("whatsapp", "WhatsApp number", { dir: "ltr", help: "With country code, e.g. 201xxxxxxxxx" })}
        {f("email", "Email", { dir: "ltr" })}{f("instagram", "Instagram URL", { dir: "ltr" })}
        {f("facebook", "Facebook URL", { dir: "ltr" })}<span />
        {f("address_en", "Address (English)")}{f("address_ar", "Address (Arabic)", { dir: "rtl" })}
        {f("working_hours_en", "Working hours (English)")}{f("working_hours_ar", "Working hours (Arabic)", { dir: "rtl" })}
        <p className="text-xs text-muted sm:col-span-2">Only filled-in channels appear in the footer and contact section.</p>
        <SaveBtn pending={pending} />
      </form>
    </Card>
  );
}

export function PaymentsForm({ value }: { value: PaymentMethod[] }) {
  const [v, setV] = useState(value);
  const { pending, save } = useSaver("payment_methods");
  const upd = (i: number, patch: Partial<PaymentMethod>) => setV(v.map((m, k) => (k === i ? { ...m, ...patch } : m)));
  return (
    <Card title="Payment methods">
      <form className="flex flex-col gap-5" onSubmit={(e) => { e.preventDefault(); save(v); }}>
        <p className="text-sm text-muted">“Pay online in full” goes through Paymob and is confirmed by itself; it appears at checkout only once Paymob is connected. The others are manual: you confirm the payment yourself on the order.</p>
        {v.map((m, i) => (
          <div key={m.id} className="grid gap-3 rounded-xl border border-line p-4 sm:grid-cols-2">
            <div className="sm:col-span-2"><Toggle checked={m.enabled} onChange={(x) => upd(i, { enabled: x })} label={`${m.label_en} (${m.id})`} /></div>
            <Field label="Label (English)"><input className="field" value={m.label_en} onChange={(e) => upd(i, { label_en: e.target.value })} /></Field>
            <Field label="Label (Arabic)"><input className="field" dir="rtl" value={m.label_ar} onChange={(e) => upd(i, { label_ar: e.target.value })} /></Field>
            <Field label="Instructions (English)" help="Shown at checkout and on the confirmation page, e.g. the InstaPay handle to transfer to."><textarea className="field min-h-20" value={m.instructions_en} onChange={(e) => upd(i, { instructions_en: e.target.value })} /></Field>
            <Field label="Instructions (Arabic)"><textarea className="field min-h-20" dir="rtl" value={m.instructions_ar} onChange={(e) => upd(i, { instructions_ar: e.target.value })} /></Field>
          </div>
        ))}
        <SaveBtn pending={pending} />
      </form>
    </Card>
  );
}

export function DepositForm({ value, online }: { value: DepositSettings; online: boolean }) {
  const [v, setV] = useState(value);
  const { pending, save } = useSaver("deposit");
  return (
    <Card title="Deposit before confirming">
      <form className="grid gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); save(v); }}>
        {!online && <p className="rounded-xl bg-warn/10 p-3 text-sm text-warn sm:col-span-2">Paymob isn&apos;t connected yet. If you switch the deposit on now, customers see the instructions below and you record each payment yourself on the order.</p>}
        <div className="sm:col-span-2"><Toggle checked={v.enabled} onChange={(x) => setV({ ...v, enabled: x })} label="Ask for a deposit on every order" help="Also for cash on delivery. An order can't be confirmed or shipped until it is paid. Applies to new orders only." /></div>
        <Field label="Deposit (% of the order)" help="Rounded up to a whole pound."><input className="field" type="number" min={1} max={100} value={v.percent} onChange={(e) => setV({ ...v, percent: Number(e.target.value) })} /></Field>
        <div className="self-center"><Toggle checked={v.include_shipping} onChange={(x) => setV({ ...v, include_shipping: x })} label="Count shipping in the percentage" /></div>
        <div className="sm:col-span-2"><Field label="How to pay without Paymob" help="Shown on the order page only while online payment isn't connected, e.g. the InstaPay address to transfer to."><textarea className="field min-h-20" maxLength={1000} value={v.instructions_en} onChange={(e) => setV({ ...v, instructions_en: e.target.value })} /></Field></div>
        <SaveBtn pending={pending} />
      </form>
    </Card>
  );
}

export function CheckoutShippingForm({ checkout, shipping }: { checkout: { email_required: boolean }; shipping: { free_shipping_threshold: number | null } }) {
  const [email, setEmail] = useState(checkout.email_required);
  const [free, setFree] = useState(shipping.free_shipping_threshold == null ? "" : String(shipping.free_shipping_threshold));
  const a = useSaver("checkout");
  const b = useSaver("shipping");
  return (
    <Card title="Checkout & shipping">
      <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); a.save({ email_required: email }); b.save({ free_shipping_threshold: free === "" ? null : Number(free) }); }}>
        <Toggle checked={email} onChange={setEmail} label="Require an email address at checkout" help="Phone number is always required." />
        <Field label="Free shipping for orders above (EGP)" help="Leave empty to always charge the governorate fee."><input type="number" min="0" className="field max-w-xs" value={free} onChange={(e) => setFree(e.target.value)} /></Field>
        <SaveBtn pending={a.pending || b.pending} />
      </form>
    </Card>
  );
}

const PIXELS = {
  meta: { setting: "meta_pixel", name: "Meta Pixel IDs", where: "Events Manager → Data sources", example: "123456789012345", clean: /[^\d]/g, ok: /^\d{5,20}$/, error: "Meta Pixel IDs contain digits only (5 to 20)." },
  tiktok: { setting: "tiktok_pixel", name: "TikTok Pixel IDs", where: "TikTok Ads Manager → Tools → Events", example: "C4ABC123DEF456", clean: /[^A-Za-z0-9]/g, ok: /^[A-Z0-9]{10,40}$/, error: "TikTok Pixel IDs are letters and digits, at least 10." },
} as const;

function PixelList({ kind, value }: { kind: keyof typeof PIXELS; value: string[] }) {
  const p = PIXELS[kind];
  const [ids, setIds] = useState(value);
  const [error, setError] = useState<string | null>(null);
  const { pending, save } = useSaver(p.setting);
  return (
    <form className="flex flex-col gap-3" onSubmit={(e) => {
      e.preventDefault();
      const clean = ids.map((x) => x.trim()).filter(Boolean);
      if (clean.some((x) => !p.ok.test(x))) { setError(p.error); return; }
      setError(null); save({ ids: clean });
    }}>
      <div><p className="font-medium text-navy">{p.name}</p><p className="text-sm text-muted">{p.where}. Up to 5.</p></div>
      {ids.map((id, i) => (
        <div key={i} className="flex gap-2">
          <input className="field max-w-xs" dir="ltr" inputMode={kind === "meta" ? "numeric" : "text"} placeholder={`e.g. ${p.example}`} value={id} aria-label={`${p.name} ${i + 1}`}
            aria-invalid={id !== "" && !p.ok.test(id)} onChange={(e) => setIds(ids.map((x, j) => (j === i ? e.target.value.replace(p.clean, "").toUpperCase() : x)))} />
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setIds(ids.filter((_, j) => j !== i))}>Remove</button>
        </div>
      ))}
      {ids.length < 5 && <button type="button" className="btn btn-ghost btn-sm w-fit" onClick={() => setIds([...ids, ""])}>+ Add an ID</button>}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <SaveBtn pending={pending} />
    </form>
  );
}

export function PixelsForm({ meta, tiktok }: { meta: string[]; tiktok: string[] }) {
  return (
    <Card title="Tracking pixels">
      <p className="mb-5 text-sm text-muted">The storefront reports page views, add to cart, checkout and each order (once, with its value and order number). Empty = no tracking.</p>
      <div className="grid gap-8 md:grid-cols-2"><PixelList kind="meta" value={meta} /><PixelList kind="tiktok" value={tiktok} /></div>
    </Card>
  );
}

export function PasswordForm() {
  const toast = useToast();
  const empty = { current: "", next: "", confirm: "" };
  const [v, setV] = useState(empty);
  const [pending, start] = useTransition();
  const input = (k: keyof typeof v, label: string, help?: string) => (
    <Field label={label} help={help}>
      <input className="field" type="password" dir="ltr" required minLength={k === "current" ? 1 : 8}
        autoComplete={k === "current" ? "current-password" : "new-password"} value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} />
    </Field>
  );
  return (
    <Card title="Dashboard password">
      <form className="grid gap-4 sm:grid-cols-3" onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await updateAdminPassword(v);
          if (r.ok) { toast("Password changed — other devices were signed out"); setV(empty); } else toast(r.error, "error");
        });
      }}>
        {input("current", "Current password")}
        {input("next", "New password", "At least 8 characters")}
        {input("confirm", "Repeat new password")}
        <SaveBtn pending={pending} />
      </form>
    </Card>
  );
}

export function TeamForm({ emails, fromEnv, google, me }: { emails: string[]; fromEnv: string[]; google: boolean; me: string | null }) {
  const router = useRouter();
  const toast = useToast();
  const [list, setList] = useState(emails);
  const [draft, setDraft] = useState("");
  const [pending, start] = useTransition();
  const save = (next: string[]) => start(async () => {
    const r = await saveTeam(next);
    if (r.ok) { setList(r.emails); toast("Team saved"); router.refresh(); } else toast(r.error, "error");
  });
  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const v = draft.trim().toLowerCase();
    if (!v || list.includes(v) || fromEnv.includes(v)) { setDraft(""); return; }
    setDraft("");
    save([...list, v]);
  };
  return (
    <Card title="Team access (Sign in with Google)">
      <p className="mb-4 text-sm text-muted">
        Only these Google accounts can open the dashboard. Removing an email signs that person out straight away.
        {google ? " Once at least one email is here, the dashboard password is switched off." : (
          <> <strong className="text-warn">Google sign-in isn&apos;t connected yet</strong> — add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET on the server (see README), until then the password below is used.</>
        )}
      </p>
      <ul className="mb-4 divide-y divide-line rounded-xl border border-line">
        {fromEnv.map((e) => (
          <li key={e} className="flex min-h-12 items-center justify-between gap-3 px-4 text-sm">
            <span className="truncate" dir="ltr">{e}</span><span className="text-xs text-muted">Owner (set on the server)</span>
          </li>
        ))}
        {list.map((e) => (
          <li key={e} className="flex min-h-12 items-center justify-between gap-3 px-4 text-sm">
            <span className="truncate" dir="ltr">{e}{e === me && <span className="ms-2 text-xs text-muted">(you)</span>}</span>
            {e !== me && (
              <button type="button" disabled={pending} onClick={() => save(list.filter((x) => x !== e))}
                className="min-h-11 px-2 text-sm text-danger hover:underline">Remove</button>
            )}
          </li>
        ))}
        {!fromEnv.length && !list.length && <li className="px-4 py-3 text-sm text-muted">No one yet — add your own Gmail first.</li>}
      </ul>
      <form onSubmit={add} className="flex flex-wrap gap-2">
        <input className="field max-w-sm flex-1" type="email" dir="ltr" placeholder="name@gmail.com" aria-label="Google email to add"
          value={draft} onChange={(e) => setDraft(e.target.value)} required />
        <button className="btn btn-primary btn-sm" disabled={pending}>{pending ? "Saving…" : "Add"}</button>
      </form>
    </Card>
  );
}

export function DentistsPageForm({ value }: { value: DentistsPageSettings }) {
  const [v, setV] = useState(value);
  const { pending, save } = useSaver("dentists_page");
  const text = (k: keyof DentistsPageSettings, label: string, rtl = false, area = false) => (
    <Field label={label}>
      {area
        ? <textarea className="field min-h-20" dir={rtl ? "rtl" : undefined} value={String(v[k] ?? "")} onChange={(e) => setV({ ...v, [k]: e.target.value })} />
        : <input className="field" dir={rtl ? "rtl" : undefined} value={String(v[k] ?? "")} onChange={(e) => setV({ ...v, [k]: e.target.value })} />}
    </Field>
  );
  return (
    <Card title="Dentists page — layout & “Equip the whole clinic” banner">
      <form className="grid gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); save(v); }}>
        <div className="sm:col-span-2 grid gap-3">
          <Toggle checked={v.collapse_categories} onChange={(x) => setV({ ...v, collapse_categories: x })}
            label="Fold categories" help="On: each category shows as one row and opens its products when tapped (a short page). Off: every category shows its products at once." />
          <Toggle checked={v.clinic_enabled} onChange={(x) => setV({ ...v, clinic_enabled: x })}
            label="Show the clinic banner" help="The big banner at the top of the Dentists page that opens Clinic setup." />
        </div>
        {text("clinic_eyebrow_en", "Small line above (English)")}
        {text("clinic_eyebrow_ar", "Small line above (Arabic)", true)}
        {text("clinic_title_en", "Headline (English)")}
        {text("clinic_title_ar", "Headline (Arabic)", true)}
        {text("clinic_text_en", "Text (English)", false, true)}
        {text("clinic_text_ar", "Text (Arabic)", true, true)}
        <Field label="Banner photo" help="Landscape. Empty = the “Setting up a clinic?” photo from Website content.">
          <ImageInput value={v.clinic_image} onChange={(x) => setV({ ...v, clinic_image: x })} folder="content" />
        </Field>
        <p className="self-end text-xs text-muted">The last word of the headline is highlighted in teal.</p>
        <SaveBtn pending={pending} />
      </form>
    </Card>
  );
}
