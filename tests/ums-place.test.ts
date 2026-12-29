import { test } from "node:test";
import assert from "node:assert/strict";
import { place } from "../scripts/lib/ums-place";

test("clinic devices stay out of the Dentists types", () => {
  assert.deepEqual(place("Woson Dental Unit", ["equipment", "dental-units"]), { clinic: true, categories: ["dental-units"], specialties: [] });
  assert.equal(place("Autoclave Getidy", [])?.clinic, true);
  assert.equal(place("Ultrasonic tips G1", ["ultrasonic-scalers-and-polisher"])?.clinic, false);
});
test("everything else gets the precise type and its specialties", () => {
  assert.deepEqual(place("Mani K File 8", ["clinical", "endodontics", "manual-files", "k-files"]), { clinic: false, categories: ["endo-manual-files"], specialties: ["endodontics"] });
  assert.deepEqual(place("Any-Com", ["clinical", "composite", "restorative"])?.categories, ["composites"]);
  assert.deepEqual(place("Kemdent Pink Wax 1 sheet", ["year-2"])?.categories, ["impression-lab"]);
  assert.equal(place("Anti Spot", []), null);
});
