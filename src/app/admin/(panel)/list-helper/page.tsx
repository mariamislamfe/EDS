import Link from "next/link";
import { requireStaffPage } from "@/lib/admin/auth";
import { q } from "@/lib/db";
import { PageHeader } from "@/components/admin/ui";
import { ListHelperManager } from "@/components/admin/ListHelperManager";

export const metadata = { title: "List helper" };

export default async function ListHelperAdmin() {
  await requireStaffPage();
  const [misses, aliases] = await Promise.all([
    q<{ term_norm: string; sample: string; hits: number; last_seen: Date }>(
      `select term_norm, sample, hits, last_seen from list_misses order by hits desc, last_seen desc limit 100`),
    q<{ id: string; alias: string; term: string }>(`select id, alias, term from list_aliases order by created_at desc, alias`),
  ]);
  return (
    <>
      <PageHeader title="List helper"
        text="Students paste or photograph their university list on “Check my list”, and each line is matched to your products by name — free, no AI. When a line isn't matched it shows up here: tell it what the word means once, and every future list gets it right."
        actions={<Link href="/list-check" target="_blank" className="btn btn-ghost btn-sm">Open Check my list</Link>} />
      <ListHelperManager
        misses={misses.map((m) => ({ term: m.term_norm, sample: m.sample, hits: m.hits, lastSeen: new Date(m.last_seen).toISOString() }))}
        aliases={aliases} />
    </>
  );
}
