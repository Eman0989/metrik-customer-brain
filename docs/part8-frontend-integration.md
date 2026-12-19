# Part 8 integration

Use [the v5 supplement](../src/mocks/metrik-impact-v5.json) alongside v4. Read data.part8.impact and data.part8.evaluation. Keep the v2–v4 datasets unchanged. No new dependencies, credentials or UI changes are required.

| Read-only request | Exact 200 response | Data path in v5 |
|---|---|---|
| GET /api/impact | [impact.json](examples/part8/impact.json) | data.part8.impact |
| GET /api/evaluation | [evaluation.json](examples/part8/evaluation.json) | data.part8.evaluation |

No body or parameters. Each route returns the corresponding object in data with success, error and meta. These are frozen demo snapshots. The evaluation route excludes conversational text, trace IDs, tool inputs and credentials. Keep raw tests/evaluation files server-side. Do not copy them into public assets.

## Impact

Show the synthetic badge and period. Format integer USD cents only at display time. Show null as unknown. Records join by customer_id to preview v2 profitability, usage, discovery and recommendations. Resolve evidence_ids there. Contacts join to v4 data.part7 by prospect_id and evidence_ids. Network counts use the separate as_of timestamp. Public use cases provide context only.

- active_mrr sums active subscriptions. cancelled_last_paid_revenue uses each cancelled account’s last paid month. recoverable_history_cents includes only cancelled RECOVER candidates. Verify current compatibility before action.
- exposure_cents sums active OPTIMISE or RETAIN subscriptions. This operational review list has no measured churn probability. eligible_infrastructure_cents covers the same list. Each account contributes once per measure. Never sum these overlapping measures.
- observed_negative_cents sums measured negative preview contributions. negative_contribution_cents stays null when any active account lacks costs. Preview contribution deducts infrastructure and support only.
- CONTACT counts eligible opportunities. No conversion, sending or revenue is assumed.

## Editable scenarios

Use the repository's [impact module](../src/lib/profitability/impact.ts) with its existing Zod dependency. Previous standalone handoffs can use the JSON examples directly. For local recalculation copy the module with recurring.ts, contribution.ts and the existing shared types.

```ts
import v5 from "@/mocks/metrik-impact-v5.json"
import { Assumptions, simulateImpact } from "@/lib/profitability/impact"
const { measurements, scenarios } = v5.data.part8.impact
const input = Assumptions.parse({ ...scenarios.base.assumptions, recovery_rate: 0.15 })
const result = simulateImpact(measurements as Parameters<typeof simulateImpact>[0], input)
```

All rates are fractions from 0 to 1. Convert percentages once. Integer incremental_cents is the monthly uplift per expansion. Multiply it by expansion_accounts and then expansion_rate. Multiply eligible historical revenue by recovery_rate, exposure by retention_rate and eligible infrastructure by optimisation_rate. Round each monetary result to the nearest cent. Hours equal all accounts reviewed × (manual_minutes − assisted_minutes) × monthly_frequency / 60. Multiply unrounded hours by hourly_cents for capacity value. Negative hours indicate extra work. No payroll or realised benefit is measured. Never add these estimates to MRR.

## Evaluation

Render baseline and offline as separate 20-question runs. Group by response_mode to distinguish unavailable responses. Show live and fallback_during_live separately. not_attempted lists questions skipped after the provider cap. Use each group's maximum, passed, critical and accepted. Show review as pending with no credit. Never normalise the ten live answers into a full benchmark. Rows contain scope-safe reference IDs, timing in milliseconds, token counts where reported and the failure or review reason. See [criterion outcomes](evaluation-report.md).

Run node tests/evaluation/run.mjs --report from the repository root to regenerate both examples, v5 and the report from hash-checked captures. Offline reruns with --fresh create new captures and ungraded audits. They cannot inherit previous judgements. No new paid run is authorised.
