import { readCutout } from "@/lib/image-background-store";

/**
 * Serves a saved cut-out (category-card photo with its white background removed).
 * The bytes never change for a key, so browsers and the CDN keep them for a year.
 */
export const runtime = "nodejs";

export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const key = /^([a-f0-9]{24})\.webp$/.exec(file)?.[1];
  if (!key) return new Response("Not found", { status: 404 });
  const data = await readCutout(key).catch(() => null);
  if (!data) return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": "image/webp",
      "Content-Length": String(data.length),
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
