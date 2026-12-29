import { test } from "node:test";
import assert from "node:assert/strict";
import { audienceOf, place, yearsOf } from "../scripts/lib/ums-place";
import { merge, readTemplate } from "../scripts/lib/ums-source";

test("clinic devices stay out of the Dentists types", () => {
  assert.deepEqual(place("Woson Dental Unit", ["equipment", "dental-units"]), { clinic: true, categories: ["dental-units"], specialties: [] });
  assert.equal(place("Autoclave Getidy", [])?.clinic, true);
  assert.equal(place("Ultrasonic tips G1", ["ultrasonic-scalers-and-polisher"])?.clinic, false);
});
test("everything else gets the precise type and its specialties", () => {
  assert.deepEqual(place("Mani K File 8", ["clinical", "endodontics", "manual-files", "k-files"]), { clinic: false, categories: ["endo-manual-files"], specialties: ["endodontics"] });
  assert.deepEqual(place("Any-Com", ["clinical", "composite", "restorative"])?.categories, ["composites"]);
  assert.deepEqual(place("Kemdent Pink Wax 1 sheet", ["year-2"])?.categories, ["impression-lab"]);
  assert.deepEqual(place("Promedica Softliner", [])?.categories, ["impression-lab"]);
  assert.equal(place("Anti Spot", []), null);
});

test("university years go to the Students page", () => {
  assert.deepEqual(yearsOf(["clinical", "year-3", "year-2"]), [2, 3]);
  assert.equal(audienceOf(["year-2"]), "student");
  assert.equal(audienceOf(["year-2", "clinical"]), "both");
  assert.equal(audienceOf(["clinical"]), "dentist");
});
test("their list is the built-in one with edits, additions and deletions", () => {
  assert.equal(readTemplate("`a\\\\n\\`b`c", 1), "a\\n`b");
  const r = merge<{ id: string | number; name?: string; _deleted?: boolean; price?: number }>(
    [{ id: 1, name: "A", price: 1 }, { id: 2, name: "B" }, { id: 3, name: "C" }], { 1: { id: 1, price: 5 }, 2: { id: 2, _deleted: true }, 9: { id: 9, name: "New" } });
  assert.deepEqual(r.live.map((p) => [p.name, p.price]), [["New", undefined], ["A", 5], ["C", undefined]]);
  assert.deepEqual(r.deleted.map((p) => p.name), ["B"]);
});
