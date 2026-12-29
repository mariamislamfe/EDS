import test from "node:test";
import assert from "node:assert/strict";
import { listHref, withParams } from "../src/lib/utils";

test("filtered lists open /…/browse, plain pages and other links stay as they are", () => {
  assert.equal(listHref("/shop?brand=apple"), "/shop/browse?brand=apple");
  assert.equal(listHref("/students/third-year?subject=1#all"), "/students/third-year/browse?subject=1#all");
  assert.equal(listHref("/shop/browse?q=a"), "/shop/browse?q=a");
  assert.equal(listHref("/offers"), "/offers");
  assert.equal(listHref("/categories/x?sort=best"), "/categories/x?sort=best");
  assert.equal(listHref("https://wa.me/2?text=/shop?x"), "https://wa.me/2?text=/shop?x");
  assert.equal(withParams("/dentists", {}, { category: "burs" }), "/dentists/browse?category=burs");
  assert.equal(withParams("/dentists", {}, {}), "/dentists");
});
