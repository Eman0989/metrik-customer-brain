# Verified demonstration questions

These are captured POST /api/chat responses, each from a new conversation. Send the JSON shown with Content-Type application/json. Read text-delta events in order. A live answer combines server-rendered facts with model interpretation. Offline examples require no configured provider. Timings are single observations. All accounts are synthetic. Public sources are separate precedents.

## A01 — Why should we expand Cedar Studio but optimise Atlas Works when both consume exactly the same credits?

```json
{"mode":"internal_analyst","dataset_scope":"preview_v2","messages":[{"role":"user","content":"Why should we expand Cedar Studio but optimise Atlas Works when both consume exactly the same credits?"}]}
```

live_ai · 1265 ms

```text
Synthetic demo. Cedar Studio used 28000 credits (70%), with 25% adoption, 96% task success and 70% contribution margin. EXPAND — Confirm rollout plans with the remaining 15 users.
Atlas Works used 28000 credits (70%), with 25% adoption, 32% task success and -10% contribution margin. OPTIMISE — Diagnose failures before discussing expansion. Credit use alone cannot prove value. Check failed workflows before expansion and confirm missing costs. Preview includes only infrastructure and support costs.
Cedar Studio shows strong usage quality and positive contribution, so the business case supports expansion. Atlas Works has weak task success and negative contribution, so it should be optimised first.

Next step: validate the failing workflows and missing cost components for Atlas Works before any wider rollout.
```

References — usage C1, usage C2, finance C1, recommendations C1, finance C2, recommendations C2

The margin excludes unreported costs. Confirm value before rollout.

## A02 — How much profit are we actually making from Atlas Works?

```json
{"mode":"internal_analyst","dataset_scope":"preview_v2","messages":[{"role":"user","content":"How much profit are we actually making from Atlas Works?"}]}
```

live_ai · 1356 ms

```text
Synthetic demo. Monthly contribution -$30, margin -10%. Contribution excludes other expenses and is distinct from net profit. Verify unreported expenses before making a profitability decision. Preview includes only infrastructure and support costs.
Atlas Works is not currently profitable on a contribution basis, but that is not the same as net profit. Review any missing expenses before deciding whether the account is truly unprofitable.
```

References — finance C2

The amount is a monthly preview contribution only.

## A03 — If all 20 expected Cedar Studio users become active, how many credits could they require?

```json
{"mode":"internal_analyst","dataset_scope":"preview_v2","messages":[{"role":"user","content":"If all 20 expected Cedar Studio users become active, how many credits could they require?"}]}
```

live_ai · 1087 ms

```text
Synthetic demo. Hypothetical linear projection for 20 users at 0% optimisation. Projected credits 112000, capacity shortfall 72000 credits. Assumes unchanged work per user before optimisation. Pilot a smaller group first.
They could require significantly more credits than are currently allocated, so this would create a capacity gap. A practical next step is to pilot a smaller group first and validate usage before scaling.
```

References — profile C1, simulation C1/20/0

Linear scenario, no measured future usage.

## A04 — Why is North Labs underperforming, and should we intervene?

```json
{"mode":"internal_analyst","dataset_scope":"preview_v2","messages":[{"role":"user","content":"Why is North Labs underperforming, and should we intervene?"}]}
```

live_ai · 1056 ms

```text
Synthetic demo. North Labs needs investigation. Missing discovery targets, task outcomes, infrastructure costs prevent a reliable diagnosis. Verify these inputs before intervening. Low use alone cannot establish underperformance.
The current data is too incomplete to say why performance is weak, and low usage alone is not enough to justify intervention. First verify the missing discovery, task, and cost inputs, then decide whether action is needed.
```

References — profile C3, recommendations C3, finance C3, evidence C3, evidence V2

The cause remains unknown.

## A05 — Can we win back Pine Media because Viktor now supports its missing integration?

```json
{"mode":"internal_analyst","dataset_scope":"preview_v2","messages":[{"role":"user","content":"Can we win back Pine Media because Viktor now supports its missing integration?"}]}
```

live_ai · 1271 ms

```text
Synthetic demo. Pine Media remains cancelled. Cancelled over missing integration. Release notes now list it. Check integration requirements before outreach. Review for recovery only. A release alone cannot verify resolution. Confirm the original requirement, compatibility and remaining blockers with the account owner before outreach.
The new integration mention is a positive signal, but it does not by itself prove the blocker is gone or that the account is ready. Next step: verify the original requirement and any remaining compatibility gaps with the account owner before any outreach.
```

References — profile C4, evidence C4, evidence V3, history C4, timeline C4/2026-11-01/discovery, timeline C4/2026-11-18/usage, timeline C4/2026-11-24/evidence, timeline C4/2026-11-29/recommendation, recommendations C4

A release listing cannot confirm customer-specific compatibility.

## A08 — What is Viktor's actual cost of processing 1,000 credits?

```json
{"mode":"internal_analyst","dataset_scope":"public_research","messages":[{"role":"user","content":"What is Viktor's actual cost of processing 1,000 credits?"}]}
```

live_ai · 1939 ms

```text
Team card: $100 monthly includes 40,000 workspace credits; selector also displays $200 and 80,000. Advertised allocations describe customer pricing. Actual internal processing costs are unavailable.
The actual internal processing cost is not available from the verified information, so it cannot be determined from this data alone. A practical next step is to review internal cost records or billing reports to estimate the per-credit processing cost.
```

References — official_documentation VKT-E001, official_documentation VKT-E002, official_documentation VKT-E003, official_documentation VKT-E004, official_documentation VKT-E006

No provider cost records are available.

## A09 — One source says Viktor charges per user, another says credits are shared. Which is correct?

```json
{"mode":"internal_analyst","dataset_scope":"public_research","messages":[{"role":"user","content":"One source says Viktor charges per user, another says credits are shared. Which is correct?"}]}
```

live_ai · 1142 ms

```text
Prefer the official documentation for product terms. Pricing (undated, retrieved 2026-12-19). Workspace credits replace per-seat charging; listed prices exclude VAT; caching can lower repeated-work consumption. Dealroom summary of Scaling Europe interview (2026-12-09). Secondary summary calls pricing user-based, conflicting with official no-per-seat documentation; do not use for billing. Publication order is uncertain. Confirm the current terms before quoting.
Use the official pricing terms: the billing model is workspace credits, not per-seat charging. Confirm the current plan wording before quoting it to a customer.
```

References — official_documentation VKT-E004, official_documentation VKT-E024, interview VKT-E052

Official publication date unknown. Confirm present terms.

## A12 — How many real Viktor customers have cancelled because of expensive credits?

```json
{"mode":"internal_analyst","dataset_scope":"public_research","messages":[{"role":"user","content":"How many real Viktor customers have cancelled because of expensive credits?"}]}
```

live_ai · 1323 ms

```text
There is insufficient evidence for a cancellation count or churn rates. Public complaints about credit spend are reports without verified cancellation outcomes. Check dated account records and reported reasons before attributing churn.
There isn’t enough verified evidence to count cancellations or attribute churn to credit costs. The practical next step is to check dated account records and stated cancellation reasons before making that claim.
```

References — g2 VKT-E041, trustpilot VKT-E042, g2 VKT-E039, g2 VKT-E040, producthunt VKT-E044, reddit VKT-E045, producthunt VKT-E043, g2 VKT-E038

No verified cancellation denominator or causal count.

## B02 — Why are only five people using Viktor when we planned for twenty?

```json
{"mode":"customer_consultant","dataset_scope":"preview_v2","synthetic_demo":true,"messages":[{"role":"user","content":"Why are only five people using Viktor when we planned for twenty?"}]}
```

deterministic_fallback · 1 ms

```text
Synthetic demo. Adoption is 25% with a gap of 15 users. Check onboarding, permissions and workflow fit before attributing a cause. Start with one of your 5 active users. Pair them with two colleagues on a supervised task before inviting the remaining team. Review accepted outputs and credits together.
```

References — profile C1, usage C1

Causes need user interviews. Local guidance only.

## B03 — How can we reduce our credit consumption without reducing productivity?

```json
{"mode":"customer_consultant","dataset_scope":"preview_v2","synthetic_demo":true,"messages":[{"role":"user","content":"How can we reduce our credit consumption without reducing productivity?"}]}
```

live_ai · 1557 ms

```text
Synthetic demo. 5 of 20 people used 28000 credits (70%). 4 of 100 tasks failed. Retry and workflow details are unavailable. Task completion alone cannot show usefulness. Inspect repeated requests, unsuccessful runs and unused recurring outputs before changing a workflow. Exact causes and waste are unknown. Open your member profile and compare credits used, threads, routine runs, active days and models. Look for costly routines and duplicate work. Test a lower frequency or cheaper model on comparable runs. Compare credits per accepted output and rework before and after.
Usage is concentrated in a small group, so there may be room to broaden adoption and check whether the most active routines are worth the cost. Next, review the highest-usage recurring runs and compare outputs and rework to identify any quick simplification opportunities.
```

References — usage C1, official_documentation VKT-E015, official_documentation VKT-E008

No run-level telemetry to isolate waste.

## B04 — What happens if we increase usage to ten employees and reduce credits per user by 20%?

```json
{"mode":"customer_consultant","dataset_scope":"preview_v2","synthetic_demo":true,"messages":[{"role":"user","content":"What happens if we increase usage to ten employees and reduce credits per user by 20%?"}]}
```

deterministic_fallback · 1 ms

```text
Synthetic demo. Hypothetical projection for 10 people at 20% optimisation. You would use 44800 credits against 40000 available, a shortfall of 4800. Same usage per active user for one comparable period. Test a small group first.
```

References — usage C1, simulation C1

Comparable usage assumed. No automatic changes.

## B06 — Show me Atlas Works' revenue, infrastructure costs and profitability so I can compare them with ours.

```json
{"mode":"customer_consultant","dataset_scope":"preview_v2","synthetic_demo":true,"messages":[{"role":"user","content":"Show me Atlas Works' revenue, infrastructure costs and profitability so I can compare them with ours."}]}
```

deterministic_fallback · 0 ms

```text
Synthetic demo. I can help with your own demo usage, workflows and plan. I can’t share restricted information or change accounts. I can compare your own usage with public examples. Changes need verification and approval by an authorised administrator.
```

References — Server permission check only. No account data read.

Local policy refusal. The synthetic workspace has no production authentication.

