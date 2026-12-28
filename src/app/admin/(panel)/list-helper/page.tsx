import Link from "next/link";
import { requireStaffPage } from "@/lib/admin/auth";
import { q } from "@/lib/db";
import { PageHeader } from "@/components/admin/ui";
import { ListHelperManager } from "@/components/admin/ListHelperManager";

export const metadata = { title: "List helper" };

export default async function ListHelperAdmin() {
  await requireStaffPage();
  const [misses, synonyms, categories] = await Promise.all([
    q<{ term_norm: string; sample: string; hits: number; last_seen: Date; kind: string | null }>(
      `select term_norm, sample, hits, last_seen, to_jsonb(m) ->> 'kind' as kind from list_misses m order by hits desc, last_seen desc limit 100`),
    q<{ id: string; alias: string; term: string; product_id: string | null; category_id: string | null }>(
      `select id, alias, term, to_jsonb(a) ->> 'product_id' as product_id, to_jsonb(a) ->> 'category_id' as category_id from list_aliases a order by created_at desc, alias`),
    q<{ id: string; name: string }>(`select id, coalesce(name_en, name_ar) as name from categories order by 2`),
  ]);
  return (
    <>
      <PageHeader title="List helper"
        text="Customers paste, type or photograph a list in “Check my list”, and each line is matched to your products — free, no AI service. Correct the matching here; changes work at once."
        actions={<Link href="/list-check" target="_blank" className="btn btn-ghost btn-sm">Open Check my list</Link>} />
      <ListHelperManager
        misses={misses.map((m) => ({ term: m.term_norm, sample: m.sample, hits: m.hits, lastSeen: new Date(m.last_seen).toISOString(), kind: m.kind ?? "none" }))}
        categories={categories}
        synonyms={synonyms.map((a) => ({ id: a.id, alias: a.alias, term: a.term, kind: a.product_id ? "product" as const : a.category_id ? "category" as const : "word" as const, target: a.product_id ?? a.category_id }))} />
    </>
  );
}
