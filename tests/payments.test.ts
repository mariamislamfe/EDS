import { test } from "node:test";
import assert from "node:assert/strict";
import { readTransaction, signTransaction, verifyTransaction } from "../src/lib/paymob-hmac";
import { normalizePhone } from "../src/lib/customer/phone";

const id = "3f0c1f0e-1111-4222-8333-abcdefabcdef";
const obj = (over: Record<string, unknown> = {}) => ({
  id: 77, amount_cents: 15000, created_at: "2026-12-28T10:00:00", currency: "EGP", error_occured: false, has_parent_transaction: false, integration_id: 111, is_3d_secure: true,
  is_auth: false, is_capture: false, is_refunded: false, is_standalone_payment: true, is_voided: false, order: { id: 5, merchant_order_id: id }, owner: 1, pending: false,
  source_data: { pan: "2346", sub_type: "MasterCard", type: "card" }, success: true, ...over,
});

test("only a message signed with our secret is accepted", () => {
  const good = signTransaction(obj(), "secret");
  assert.equal(verifyTransaction(obj(), good, "secret"), true);
  assert.equal(verifyTransaction(obj({ amount_cents: 1 }), good, "secret"), false);
  assert.equal(verifyTransaction(obj({ success: false }), good, "secret"), false);
  assert.equal(verifyTransaction(obj(), good, "other"), false);
  assert.equal(verifyTransaction(obj(), null, "secret"), false);
  assert.equal(verifyTransaction(obj(), "zz", "secret"), false);
  assert.equal(verifyTransaction(obj(), signTransaction(obj(), ""), ""), false); // no secret configured
});
test("payment results", () => {
  assert.deepEqual(readTransaction(obj()), { payment: id, ref: "77", amount: 150, currency: "EGP", integration: "111", result: "paid" });
  assert.equal(readTransaction(obj({ success: false }))?.result, "failed");
  assert.equal(readTransaction(obj({ pending: true, success: false }))?.result, "pending");
  assert.equal(readTransaction(obj({ is_refund: true }))?.result, "refunded");
  assert.equal(readTransaction(obj({ is_refund: true, success: false }))?.result, "pending"); // a refund that failed changes nothing
  assert.equal(readTransaction(obj({ order: { id: 5 } })), null);
});
test("one mobile number, however it is written", () => {
  for (const v of ["01012345678", "+201012345678", "00201012345678", "201012345678", "010 1234 5678", "٠١٠١٢٣٤٥٦٧٨", "1012345678"]) assert.equal(normalizePhone(v), "+201012345678", v);
  for (const v of ["", "0101234567", "01312345678", "+966501234567", "0212345678", "010123456789"]) assert.equal(normalizePhone(v), null, v);
});
