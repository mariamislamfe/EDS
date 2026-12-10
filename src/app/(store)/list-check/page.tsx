import type { Metadata } from "next";
import { getSettings } from "@/lib/catalog";
import { ListChecker } from "@/components/students/ListChecker";

export const metadata: Metadata = {
  title: "Check my list",
  description: "Paste or photograph your university list and see every item we have, its options and the price difference between them.",
};

export default async function ListCheckPage() {
  const settings = await getSettings().catch(() => null);
  return (
    <>
      <section className="container-x pb-8 pt-10 lg:pt-14">
        <p className="eyebrow">For students · free</p>
        <h1 className="display mt-3 text-[clamp(2.4rem,6vw,4.6rem)] leading-[0.95]">
          Check your <span className="accent text-teal-strong">list.</span>
        </h1>
        <p className="mt-4 max-w-2xl text-lg leading-relaxed text-muted">
          Paste your university&apos;s list or add a photo of it. We&apos;ll find every item we stock, show the options for each one
          and how much the prices differ — then add it all to your cart in one go.
        </p>
      </section>
      <ListChecker whatsapp={settings?.store.whatsapp ?? null} />
    </>
  );
}
