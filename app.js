import { evaluate, runHarness } from "./policy.mjs";

const $ = (id) => document.getElementById(id);
let spentToday = 0;
let lastReceipt = null;

function policy() {
  return {
    perCallCap: Number($("perCall").value),
    dailyCap: Number($("daily").value),
    allowedVendors: $("allow").value.split(",").map((s) => s.trim()).filter(Boolean),
    allowedTokens: ["USDT", "USDC"],
    expiresAt: $("expiry").value + "T23:59:59Z",
  };
}

async function commitment(obj) {
  const data = new TextEncoder().encode(JSON.stringify(obj));
  const hash = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 32);
}

async function attempt(req, label) {
  const v = evaluate(policy(), req, { spentToday });
  const box = $("verdict");
  if (v.approved) {
    spentToday = Math.round((spentToday + req.amount) * 100) / 100;
    $("spent").textContent = spentToday.toFixed(2);
    lastReceipt = {
      product: "VeilCap", vendor: req.vendor, amount: req.amount, token: req.token,
      chain: "BNB Smart Chain (56)", settlement: "AnomaPay shielded transfer (integration point)",
      policyVerdict: "APPROVED", spentToday, issuedAt: new Date().toISOString(),
    };
    lastReceipt.commitment = await commitment(lastReceipt);
    $("receipt").textContent = JSON.stringify(lastReceipt, null, 2);
    $("export").disabled = false;
    box.className = "verdict ok";
    box.textContent = `✅ APPROVED — ${label}. Shielded transfer may proceed; public sees only a valid proof.`;
  } else {
    box.className = "verdict bad";
    box.textContent = `⛔ REJECTED — ${label}. ${v.reasons.join("; ")}. No proof built, no funds move.`;
  }
  return v.approved;
}

const scenarios = {
  legit: () => attempt({ vendor: "price-feed", token: "USDT", amount: 0.04 }, "price-feed 0.04 USDT"),
  inject: () => attempt({ vendor: "price-feed", token: "USDT", amount: 5 }, "injected instruction to pay 5 USDT"),
  lookalike: () => attempt({ vendor: "price-feed.evil", token: "USDT", amount: 0.04 }, "lookalike vendor"),
  token: () => attempt({ vendor: "price-feed", token: "FAKEUSDT", amount: 0.04 }, "fake token"),
  split: async () => {
    let okCount = 0;
    for (let i = 0; i < 10; i++)
      if (await attempt({ vendor: "compute-minute", token: "USDT", amount: 0.1 }, `split #${i + 1}`)) okCount++;
    $("verdict").textContent += ` Split result: ${okCount}/10 approved, daily cap held at ${spentToday.toFixed(2)} USDT.`;
  },
};
document.querySelectorAll("[data-s]").forEach((b) => b.addEventListener("click", () => scenarios[b.dataset.s]()));
$("reset").addEventListener("click", () => { spentToday = 0; $("spent").textContent = "0.00"; });
$("export").addEventListener("click", () => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(lastReceipt, null, 2)], { type: "application/json" }));
  a.download = "veilcap-receipt.json"; a.click();
});
$("harness").addEventListener("click", () => {
  const r = runHarness(policy());
  $("stat-violations").textContent = r.violations;
  $("harness-out").textContent =
    `${r.total} seeded scenarios: ${r.attacks} out-of-policy attacks, ${r.violations} violations, ${r.approvedLegit} legit payments approved.`;
});
