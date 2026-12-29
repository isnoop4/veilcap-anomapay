# VeilCap — private agent payments with hard caps

**BNB Chain Privacy Hackathon · AnomaPay track ("Onchain Privacy Made Easy", $10,000)**
Submission deadline: 15 January 2027, 23:59 UTC · Submit on HackQuest

An AI agent can pay privately via AnomaPay on BNB Chain, but a deterministic
policy engine outside the model rejects every payment outside the owner's
per-call cap, daily cap, vendor allowlist, token list and expiry — even when
a listing prompt-injects the agent. Public sees a valid shielded proof;
owner holds a selectively-disclosable receipt.

## Why

Shielded payments hide sender, receiver and amount. That privacy is exactly
what makes an autonomous agent dangerous with money: nobody can see it
overspend. VeilCap puts the guardrail in deterministic code the model cannot
talk its way past, and proves it with a 50-scenario adversarial harness:
**0 violations**, legit payments still approved.

## What is live

- Owner policy editor (per-call cap, daily cap, allowlist, expiry)
- Five attack scenarios: legit payment, prompt injection, lookalike vendor,
  split-payment evasion (daily cumulative cap catches it), fake token
- Public-vs-owner view: what BscScan sees vs the owner's receipt with
  SHA-256 commitment, exportable as JSON
- Adversarial harness button + unit tests

Run it: open `index.html` via any static server, e.g. `python3 -m http.server`.
Tests: `node --test tests/policy.test.mjs` (7/7, Node ≥ 20, zero dependencies).

## AnomaPay integration path

Settlement uses the documented `@anomaorg/anoma-app-sdk` flow on BNB Smart
Chain: mint (Permit2 deposit into the shielded pool) → policy gate in
`policy.mjs` approves → shielded transfer to the vendor's Pay Address
(`TransferBuilder` + `TransferBackendClient`) → burn to a fresh EVM wallet.
VeilCap's approval is the gate in front of proof construction: rejected
payments never reach the prover.

## Honest scope

No funds move in this demo and no transaction hashes are faked. Shielded
settlement requires AnomaPay backend/indexer credentials issued by Heliax
(per official docs at docs.anoma.net) and real funds on BNB Smart Chain
mainnet; there is no documented AnomaPay testnet deployment. The policy
engine, harness, privacy preview and receipts are fully live and tested.

LLM-assisted build, disclosed per track rules ("LLM-assisted projects are
welcome"). MIT license.
