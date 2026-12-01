import sharp from "sharp";

/**
 * Does this photo sit on a clean white (or transparent) background?
 * Such photos are shown as cut-outs: blended into the card so the white box
 * disappears. Checked once on the server and stored in `image_backgrounds`;
 * the browser never re-checks.
 *
 * No database or framework imports, so scripts can use it too.
 * Returns null when the photo can't be downloaded or read.
 */
export async function detectCleanBackground(url: string): Promise<boolean | null> {
  if (!/^https?:\/\//.test(url)) return null;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(20_000), headers: { "User-Agent": "Mozilla/5.0 (EDS image check)" } });
    if (!res.ok) return null;
    const input = Buffer.from(await res.arrayBuffer());
    // 48×48 copy on white (transparent pixels count as white)
    const w = 48, h = 48;
    const d = await sharp(input, { limitInputPixels: 60_000_000 })
      .flatten({ background: "#ffffff" })
      .resize(w, h, { fit: "fill" })
      .removeAlpha()
      .raw()
      .toBuffer();
    let bad = 0, n = 0;
    const check = (x: number, y: number) => {
      const i = (y * w + x) * 3;
      const r = d[i], g = d[i + 1], b = d[i + 2];
      const lo = Math.min(r, g, b), hi = Math.max(r, g, b);
      n++;
      if (lo < 238 || hi - lo > 14) bad++;
    };
    // the outer two-pixel ring must be (near-)white
    for (let x = 0; x < w; x++) { check(x, 0); check(x, 1); check(x, h - 2); check(x, h - 1); }
    for (let y = 2; y < h - 2; y++) { check(0, y); check(1, y); check(w - 2, y); check(w - 1, y); }
    return bad / n < 0.04;
  } catch {
    return null;
  }
}

/**
 * Removes a photo's white background for good: every near-white pixel connected
 * to the edge becomes transparent (white inside the product stays), the product's
 * rim is feathered so no white halo is left, and the empty margin is trimmed.
 * Returns a transparent WebP (longest side ≤ `max` px), or null if the photo
 * can't be downloaded or read.
 */
export async function makeCutout(url: string, max = 900): Promise<{ data: Buffer; width: number; height: number } | null> {
  if (!/^https?:\/\//.test(url)) return null;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(20_000), headers: { "User-Agent": "Mozilla/5.0 (EDS image cutout)" } });
    if (!res.ok) return null;
    const input = Buffer.from(await res.arrayBuffer());
    const { data: px, info } = await sharp(input, { limitInputPixels: 60_000_000 })
      .flatten({ background: "#ffffff" })
      .resize(max, max, { fit: "inside", withoutEnlargement: true })
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    const w = info.width, h = info.height, total = w * h;

    const lo = (p: number) => Math.min(px[p * 3], px[p * 3 + 1], px[p * 3 + 2]);
    // background = (almost) pure white; white products are usually a shade darker
    const whiteish = (p: number) => {
      const r = px[p * 3], g = px[p * 3 + 1], b = px[p * 3 + 2];
      return Math.min(r, g, b) >= 244 && Math.max(r, g, b) - Math.min(r, g, b) <= 10;
    };
    // ...and flat: the fill never crosses an edge, however faint
    const smooth = (a: number, b: number) =>
      Math.abs(px[a * 3] - px[b * 3]) + Math.abs(px[a * 3 + 1] - px[b * 3 + 1]) + Math.abs(px[a * 3 + 2] - px[b * 3 + 2]) <= 9;

    // flood fill the background from every edge pixel
    const bg = new Uint8Array(total);
    const stack: number[] = [];
    const seed = (p: number) => { if (!bg[p] && whiteish(p)) { bg[p] = 1; stack.push(p); } };
    const step = (from: number, p: number) => { if (!bg[p] && whiteish(p) && smooth(from, p)) { bg[p] = 1; stack.push(p); } };
    for (let x = 0; x < w; x++) { seed(x); seed((h - 1) * w + x); }
    for (let y = 0; y < h; y++) { seed(y * w); seed(y * w + w - 1); }
    while (stack.length) {
      const p = stack.pop()!;
      const x = p % w, y = (p - x) / w;
      if (x > 0) step(p, p - 1);
      if (x < w - 1) step(p, p + 1);
      if (y > 0) step(p, p - w);
      if (y < h - 1) step(p, p + w);
    }

    const out = Buffer.alloc(total * 4);
    for (let p = 0; p < total; p++) {
      const o = p * 4;
      if (bg[p]) continue; // fully transparent
      const x = p % w, y = (p - x) / w;
      const rim = (x > 0 && bg[p - 1]) || (x < w - 1 && bg[p + 1]) || (y > 0 && bg[p - w]) || (y < h - 1 && bg[p + w]);
      // rim pixels are part white: the lighter, the more transparent
      const a = rim ? Math.min(1, Math.max(0.15, (255 - lo(p)) / 60)) : 1;
      for (let c = 0; c < 3; c++) {
        const v = px[p * 3 + c];
        // undo the white mixed into semi-transparent rim pixels
        out[o + c] = a < 1 ? Math.max(0, Math.min(255, Math.round((v - 255 * (1 - a)) / a))) : v;
      }
      out[o + 3] = Math.round(a * 255);
    }

    const { data, info: done } = await sharp(out, { raw: { width: w, height: h, channels: 4 } })
      .trim({ threshold: 0 })
      .webp({ quality: 86, alphaQuality: 90, effort: 5 })
      .toBuffer({ resolveWithObject: true });
    return { data, width: done.width, height: done.height };
  } catch {
    return null;
  }
}
