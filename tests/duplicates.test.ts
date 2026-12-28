import { test } from "node:test";
import assert from "node:assert/strict";
import { compare, nameKey, type Current } from "../scripts/lib/duplicates";

const cur = (o: Partial<Current>): Current => ({ id: "1", legacy_handle: null, slug: "s", sku: null, name_en: null, name_ar: null, price: 100, images: 1, variants: 0, ...o });
const inc = (o: object) => ({ legacy_handle: "h", sku: null, name_en: "Mani K Files 25mm", name_ar: null, price: 100, images: ["a"], variants: [], ...o });

test("names match without caring about case, order or spacing, but sizes count", () => {
  assert.equal(nameKey("MANI  K-Files 25 mm"), nameKey("k files Mani 25mm"));
  assert.notEqual(nameKey("Mani K Files 25mm"), nameKey("Mani K Files 21mm"));
});
test("already imported, duplicate, new", () => {
  const site = [cur({ legacy_handle: "h", name_en: "Mani K Files 25mm", price: 120 }), cur({ id: "2", sku: "AB-1", name_en: "Mirror" })];
  const [a, b, c, d] = compare([inc({}), inc({ legacy_handle: "x", sku: "ab-1", name_en: "Other" }), inc({ legacy_handle: "y", name_en: "mirror" }), inc({ legacy_handle: "z", name_en: "Probe" })], site).map((r) => r.match);
  assert.deepEqual(a.kind === "imported" && a.changes, ["price: site 120, export 100"]);
  assert.equal(b.kind, "duplicate"); assert.equal(c.kind, "duplicate"); assert.equal(d.kind, "new");
});
