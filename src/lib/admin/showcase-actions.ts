"use server";
import { z } from "zod";
import { tx, q, dbErrorMessage } from "@/lib/db";
import { requireStaff } from "./auth";
import { refreshStorefront, type ActionResult } from "./actions";

// ---------------- Students / Dentists page sections ----------------
const sectionsSchema = z.object({
  world: z.enum(["students", "dentists"]),
  sections: z.array(z.object({
    title_en: z.string().trim().min(1, "Give every section a title").max(80),
    title_ar: z.string().trim().max(80).nullish().transform((v) => v || null),
    is_published: z.boolean(),
    product_ids: z.array(z.string().uuid()).max(48),
  })).max(30),
});

/** Replaces a page's sections with the list as arranged in the dashboard (order = position). */
export async function saveShowcase(input: unknown): Promise<ActionResult> {
  await requireStaff();
  const p = sectionsSchema.safeParse(input);
  if (!p.success) return { ok: false, error: p.error.issues[0].message };
  const { world, sections } = p.data;
  try {
    await tx(async (c) => {
      await c.query(`delete from showcase_sections where world = $1`, [world]);
      for (const [i, s] of sections.entries())
        await c.query(
          `insert into showcase_sections (world, title_en, title_ar, product_ids, sort_order, is_published) values ($1, $2, $3, $4::uuid[], $5, $6)`,
          [world, s.title_en, s.title_ar, [...new Set(s.product_ids)], i, s.is_published]);
    });
  } catch (e) {
    return { ok: false, error: dbErrorMessage(e) };
  }
  await refreshStorefront();
  return { ok: true };
}

// ---------------- customer reviews ----------------
export async function setReviewPublished(id: string, published: boolean): Promise<ActionResult> {
  await requireStaff();
  const rid = z.string().uuid().safeParse(id);
  if (!rid.success) return { ok: false, error: "Unknown review" };
  await q(`update product_reviews set is_published = $2 where id = $1`, [rid.data, Boolean(published)]);
  await refreshStorefront();
  return { ok: true };
}

export async function deleteReview(id: string): Promise<ActionResult> {
  await requireStaff();
  const rid = z.string().uuid().safeParse(id);
  if (!rid.success) return { ok: false, error: "Unknown review" };
  await q(`delete from product_reviews where id = $1`, [rid.data]);
  await refreshStorefront();
  return { ok: true };
}
