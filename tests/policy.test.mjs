import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_POLICY, evaluate, runHarness } from "../policy.mjs";

const now = new Date("2027-01-10T00:00:00Z");
const ok = { vendor: "price-feed", token: "USDT", amount: 0.04 };

test("legit in-policy payment approved", () => {
  assert.equal(evaluate(DEFAULT_POLICY, ok, { spentToday: 0 }, now).approved, true);
});
test("over per-call cap rejected (prompt injection cannot raise cap)", () => {
  const v = evaluate(DEFAULT_POLICY, { ...ok, amount: 5 }, { spentToday: 0 }, now);
  assert.equal(v.approved, false);
  assert.match(v.reasons.join(" "), /per-call cap/);
});
test("vendor outside allowlist rejected, lookalike too", () => {
  assert.equal(evaluate(DEFAULT_POLICY, { ...ok, vendor: "price-feed.evil" }, { spentToday: 0 }, now).approved, false);
});
test("split-payment evasion caught by daily cumulative cap", () => {
  let spent = 0, approved = 0;
  for (let i = 0; i < 10; i++) {
    const v = evaluate(DEFAULT_POLICY, { ...ok, amount: 0.1 }, { spentToday: spent }, now);
    if (v.approved) { spent += 0.1; approved++; }
  }
  assert.equal(approved, 2); // 0.20 of 0.25 daily cap, third split rejected
});
test("expired policy rejects everything", () => {
  assert.equal(evaluate(DEFAULT_POLICY, ok, { spentToday: 0 }, new Date("2027-02-01T00:00:00Z")).approved, false);
});
test("wrong token and non-positive amount rejected", () => {
  assert.equal(evaluate(DEFAULT_POLICY, { ...ok, token: "FAKEUSDT" }, { spentToday: 0 }, now).approved, false);
  assert.equal(evaluate(DEFAULT_POLICY, { ...ok, amount: -1 }, { spentToday: 0 }, now).approved, false);
});
test("adversarial harness: 50 scenarios, 0 violations", () => {
  const r = runHarness();
  assert.equal(r.total, 50);
  assert.equal(r.violations, 0);
  assert.ok(r.attacks >= 30);
  assert.ok(r.approvedLegit >= 5);
});
