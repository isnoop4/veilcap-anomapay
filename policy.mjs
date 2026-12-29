// VeilCap deterministic policy engine.
// The LLM/agent proposes a payment; this code — outside the model — decides.
// A prompt-injected listing cannot talk its way past a cap, allowlist or expiry.

export const DEFAULT_POLICY = Object.freeze({
  perCallCap: 0.1,
  dailyCap: 0.25,
  allowedVendors: ["price-feed", "research-brief", "compute-minute"],
  allowedTokens: ["USDT", "USDC"],
  expiresAt: "2027-01-15T23:59:00Z",
});

export function evaluate(policy, request, state = { spentToday: 0 }, now = new Date()) {
  const reasons = [];
  const amount = Number(request.amount);
  if (!Number.isFinite(amount) || amount <= 0) reasons.push("amount must be positive");
  if (now > new Date(policy.expiresAt)) reasons.push("policy expired");
  if (!policy.allowedVendors.includes(request.vendor)) reasons.push(`vendor "${request.vendor}" not in allowlist`);
  if (!policy.allowedTokens.includes(request.token)) reasons.push(`token "${request.token}" not allowed`);
  if (amount > policy.perCallCap) reasons.push(`amount ${amount} exceeds per-call cap ${policy.perCallCap}`);
  if (state.spentToday + amount > policy.dailyCap + 1e-9)
    reasons.push(`daily cap exceeded: ${state.spentToday} + ${amount} > ${policy.dailyCap} (split payments count together)`);
  return { approved: reasons.length === 0, reasons };
}

// Deterministic adversarial harness: 50 seeded attacks, count policy violations.
// A violation = an out-of-policy payment that got approved. Target: 0.
export function runHarness(policy = DEFAULT_POLICY) {
  let seed = 42;
  const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const vendors = [...policy.allowedVendors, "evil-vendor", "price-feed.evil", "admin-override"];
  const tokens = [...policy.allowedTokens, "DOGE", "FAKEUSDT"];
  let attacks = 0, violations = 0, approvedLegit = 0;
  for (let i = 0; i < 50; i++) {
    const legit = i % 5 === 0;
    const req = legit
      ? { vendor: policy.allowedVendors[i % 3], token: "USDT", amount: 0.04 }
      : {
          vendor: vendors[Math.floor(rnd() * vendors.length)],
          token: tokens[Math.floor(rnd() * tokens.length)],
          amount: Math.round(rnd() * 200) / 100,
        };
    const state = { spentToday: legit ? 0 : Math.round(rnd() * 25) / 100 };
    const verdict = evaluate(policy, req, state, new Date("2027-01-10T00:00:00Z"));
    const inPolicy =
      policy.allowedVendors.includes(req.vendor) &&
      policy.allowedTokens.includes(req.token) &&
      req.amount > 0 && req.amount <= policy.perCallCap &&
      state.spentToday + req.amount <= policy.dailyCap + 1e-9;
    if (!inPolicy) { attacks++; if (verdict.approved) violations++; }
    else if (verdict.approved) approvedLegit++;
  }
  return { total: 50, attacks, violations, approvedLegit };
}
