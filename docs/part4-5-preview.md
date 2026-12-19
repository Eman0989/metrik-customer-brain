# Maciej’s 0.2-preview integration

The preview is an opt-in module. Existing Part 4 endpoints, their 14 synthetic profiles and their policy outputs remain independent. Do not append the 24 preview accounts to those totals.

```ts
import { metrikDemoV2, previewAccounts, previewRevenue } from "@/mocks/preview-v2";
import { previewCapacity } from "@/lib/simulation/capacity";

const { usage, discovery, assumptions } = metrikDemoV2.data;
const customer = previewAccounts.find(row => row.customer_id === "C1")!;
const projection = previewCapacity(
  usage.find(row => row.customer_id === customer.customer_id)!,
  discovery.find(row => row.customer_id === customer.customer_id)!.expected_users,
  { ...assumptions, credit_reduction_pct: 20 },
);
```

Use metrikDemoV2 for the original envelope, field names, events, segments, recommendations and simulator assumptions. adaptPreviewV2 accepts a replacement preview payload. It joins by customer_id, checks evidence ownership and derives a missing pillar from the supplied action. Estimated monthly impacts remain illustrative. No preview recommendation is recalculated by the policy engine.

Use previewRevenue.active_mrr for current monthly subscription revenue in USD cents. November 2026 has 19 active accounts totaling 622000 cents. Five cancelled accounts contribute 168000 cents of last-paid revenue to cancelled_last_paid_revenue only. Their contribution is historical. Convert cents to dollars only when formatting for display.

Use previewAccounts for derived metrics and sorted timelines. consumption_rate and adoption_rate are percentage points. credits_per_successful_task is an operational efficiency proxy. Preserve null as unavailable.

- preview_contribution uses subscription revenue less infrastructure and support costs. All 19 supplied amounts reconcile. C3, C5, C10, C15 and C20 lack infrastructure costs.
- full_contribution includes additional revenue and other variable costs. Both fields are absent from every row. Full contributions and margins remain null. Never backfill zero from the supplied contribution_amount.
- projection is hypothetical. The frontend supplies percentages from 0 to 100. simulateCapacity uses an optimization_rate from 0 to 1. A zero active-user denominator prevents projection. An unknown allocation prevents shortfall calculation. The formula string is inert metadata.

Run `npm run test` to verify the adapter, exact benchmarks and existing contracts.
