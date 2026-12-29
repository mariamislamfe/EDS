import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { buildMatcher, matchLine, type IndexProduct, type Synonym } from "../src/lib/list-match";
import { normalizeTerm, parseList } from "../src/lib/list-parse";

// the shop's real catalogue (names, sizes) and synonyms: the ones it had plus those the migration adds
const products = JSON.parse(readFileSync("tests/fixtures/catalog.json", "utf8")) as IndexProduct[];
const had = JSON.parse(readFileSync("tests/fixtures/synonyms.json", "utf8")) as Synonym[];
const added = [...readFileSync("db/migrations/20261228000020_list_synonyms.sql", "utf8").split("insert into")[1].matchAll(/\('([^']+)', '([^']+)'\)/g)]
  .map((m) => ({ alias_norm: normalizeTerm(m[1]), term: m[2] }));
const known = new Set(had.map((a) => a.alias_norm));
const synonyms = [...had.filter((a) => a.alias_norm !== "periodontal probe"), ...added.filter((a) => !known.has(a.alias_norm))];
const matcher = buildMatcher(products, synonyms);

const run = (text: string, m = matcher) => {
  const [line] = parseList(text);
  assert.ok(line, `"${text}" was not read as an item`);
  const r = matchLine(line, m);
  return { ...r, names: r.options.map((o) => o.product.name), picked: r.pick == null ? null : r.options[r.pick] };
};
const values = (o: { preselect: Record<string, string> } | null) => Object.values(o?.preselect ?? {});

test("File K 10 finds K files with size 10 chosen", () => {
  const r = run("File K 10");
  assert.equal(r.status, "found");
  assert.ok(r.names.length >= 2 && r.names.every((n) => /K Files/.test(n)), r.names.join());
  r.options.forEach((o) => assert.ok(values(o).includes("#10"), `${o.product.name}: size 10 not chosen`));
});

for (const text of ["10 K", "K 10", "10K file", "k-file #10", "K-10", "10K", "كي فايل ١٠", "فايل k 10", "K files size 10"]) {
  test(`${text} gives the same result as File K 10`, () => {
    const a = run("File K 10"), b = run(text);
    assert.deepEqual([b.status, b.names, values(b.picked), b.qty], [a.status, a.names, values(a.picked), 1]);
  });
}

test("GP 25 finds gutta percha in size 25, not a rotary file", () => {
  for (const text of ["GP 25", "25 gp", "gutta percha 25", "جاتا بيركا ٢٥"]) {
    const r = run(text);
    assert.equal(r.status, "found", text);
    assert.ok(r.names.every((n) => /Gutta Percha/.test(n)), r.names.join());
    assert.ok(values(r.picked).includes("#25"), text);
    assert.equal(r.qty, 1);
  }
});

test("GP 25/04 also asks for the taper", () => {
  const r = run("GP 30/04");
  assert.equal(r.status, "found");
  assert.deepEqual(values(r.picked).sort(), ["#30", "4%"]);
});

test("gutta percha and GP give the same product", () => {
  const a = run("gutta percha"), b = run("GP");
  assert.match(a.picked!.product.name, /^Meta Gutta Percha/);
  assert.deepEqual(b.names, a.names);
});

test("Arabic words reach the English products", () => {
  for (const [text, re] of [["بروب", /prop|probe/i], ["ميرور", /mirror/i], ["المرايه", /mirror/i], ["جوانتي", /glove/i], ["جفت", /tweezer/i], ["فايلات", /file/i]] as const) {
    const r = run(text);
    assert.equal(r.status, "found", text);
    assert.ok(r.names.every((n) => re.test(n)), `${text}: ${r.names}`);
  }
});

test("periodontal probe is the periodontal one", () => assert.match(run("Periodontal probe").picked!.product.name, /predontal/));

test("curette: not stocked, so it is never shown as a match; found once the shop stocks one", () => {
  for (const text of ["كوريت", "curette", "كيورت"]) assert.deepEqual([run(text).status, run(text).pick], ["missing", null], text);
  const stocked = buildMatcher([...products, { ...products[0], id: "new", name: "Gracey Curette", name_ar: null, variants: [] }], synonyms);
  for (const text of ["كوريت", "curette", "كيورت"]) assert.equal(run(text, stocked).picked?.product.name, "Gracey Curette", text);
});

test("a size the shop doesn't have is said to be unavailable, with labelled alternatives", () => {
  for (const text of ["K file 90", "gp 90"]) {
    const r = run(text);
    assert.deepEqual([r.status, r.pick, r.size], ["size", null, "90"], text);
    assert.ok(r.options.length && r.options.every((o) => o.note), text);
  }
  const pack = run("K file 25");
  assert.equal(pack.status, "size");
  assert.match(pack.options[0].note!, /assorted pack/);
});

test("quantities", () => {
  for (const [text, qty] of [["Mouth mirror x2", 2], ["2 mirrors", 2], ["3 pcs tweezer", 3], ["كوريت عدد 4", 4], ["File K 10 x3", 3], ["جفت ×2", 2], ["GP 25 (2)", 2]] as const) assert.equal(run(text).qty, qty, text);
});

test("weak matches are suggestions, never a match", () => {
  for (const text of ["super rare thing", "bunsen burner", "typodont", "operative dentistry - 2nd year"]) {
    const r = run(text);
    assert.deepEqual([r.status, r.pick], ["missing", null], `${text}: ${r.names}`);
  }
});

test("everyday lines land on the right product", () => {
  for (const [text, re] of [["Glass slab", /^Glass Mixing Slab/], ["Wax knife", /^Wax Knife/], ["amalgam carrier", /^Amalgam Carrier/], ["Amalgam", /^(Egyptian )?Amalgam$/], ["cement spatula", /^Spatula Cement/],
    ["rubber dam", /^Flamingo Rubber Dam|^MD - Rubber Dam/], ["x-ray film", /X.?Ray Film/i], ["paper points 25", /^Meta Paper Point/], ["carbide bur 245", /245|Carbide Stone/], ["scalpel blade 15", /^Scalpel Blade/],
    ["black gloves M", /Nitrile Gloves/], ["excavator", /Excavator/], ["apex locator", /apex/i], ["mirorr", /mirror/i], ["articulater", /^Articulator/], ["h file 15", /H Files/]] as const) {
    const r = run(text);
    assert.equal(r.status, "found", `${text}: ${r.names}`);
    assert.match(r.picked!.product.name, re, `${text}: ${r.names}`);
  }
  assert.deepEqual(values(run("black gloves M").picked).sort(), ["M", "أسود"].sort());
  assert.ok(values(run("scalpel blade 15").picked).includes("No.15"));
});

test("a synonym can point at one product or a whole category", () => {
  const p = products.find((x) => x.name === "Tweezer")!, c = products.find((x) => x.categories.length)!.categories[0];
  const m = buildMatcher(products, [...synonyms, { alias_norm: "العجيبه", term: "x", product_id: p.id }, { alias_norm: "ادوات العمليات", term: "x", category_id: c }]);
  assert.deepEqual(run("العجيبه x2", m).names, ["Tweezer"]);
  assert.ok(run("ادوات العمليات", m).options.every((o) => o.product.categories.includes(c)));
});

test("a shade written in the list is chosen", () => {
  const p = { id: "ruby", slug: "ruby", name: "Ruby Composite 4g", name_ar: null, brand: "Ruby", image: null, price: 179, compare_at_price: null, in_stock: true, sales: 0, option_names: ["Shade"], categories: [],
    variants: ["A2", "A3"].map((s) => ({ id: s, options: { Shade: s }, price: 179, compare_at_price: null, in_stock: true })) };
  const r = matchLine({ text: "Composite A2", qty: 1 }, buildMatcher([p], []));
  assert.deepEqual(r.options[0].preselect, { Shade: "A2" });
});
