import type { MetadataRoute } from "next";
import { SITE_URL, isConfigured } from "@/lib/env";
import { getSitemapRows } from "@/lib/catalog";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = SITE_URL.replace(/\/$/, "");
  const statics = ["", "/students", "/dentists", "/clinic-setup", "/shop", "/bundles"].map((p) => ({ url: `${base}${p}`, changeFrequency: "daily" as const }));
  if (!isConfigured) return statics;
  try {
    const rows = await getSitemapRows();
    return [...statics, ...rows.map((r) => ({ url: `${base}${encodeURI(r.path)}`, lastModified: r.updated_at ?? undefined }))];
  } catch {
    return statics;
  }
}
