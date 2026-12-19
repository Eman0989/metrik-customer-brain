# METRIK data contract 1.0.0

Use the exports from `@/types`. Each strict Zod record has an inferred type, for example `CustomerSchema` and `Customer`. Parse untrusted JSON at the boundary. Unknown keys fail validation. Versioning lives on the API envelope. Coordinate breaking changes with consumers before changing the version literal.

## Values and units

- Keep IDs stable across files. Use 1–128 ASCII letters, digits, underscores or hyphens, beginning with a letter or digit. Reference arrays reject duplicates. The fixture suite checks uniqueness and typed links across files. Parsing one record cannot prove another record exists.
- Include all record keys. Use null for unavailable scalar measurements, names, private details and unknown descriptive lists. An empty reference list means no linked records. Zero, false and an empty known list are explicit values. Use the explicit unknown enum member where provided. Never infer cancellation from missing telemetry.
- Use ISO timestamps with Z or an explicit UTC offset. Calendar dates are allowed where only the day is known. Periods require start before end.
- Money uses signed safe integers in currency minor units. Profitability and commission share a three-letter uppercase currency field across amounts. Standalone money uses `{ "amount_minor": 1250, "currency": "USD" }`. Currency format is checked without a live registry. Costs may be null. Public prices cannot establish actual infrastructure cost.
- Rates use percentage points from 0 to 100. Contribution margins are signed percentage points to allow losses. Confidence and relationship strength use 0–1. Evidence quality uses low, medium or high and can be null.
- Monthly usage and allowances use credits. Users and task counts are nonnegative integers. Successful, failed and abandoned tasks are disjoint terminal states. Known totals can be below attempts for pending or unclassified work. Retries may overlap terminal states.

## Evidence and interpretation

Source records describe provenance and limitations. Evidence may have a null customer ID and excerpt. Origin describes where data came from. Claim status describes the assertion. A synthetic report remains synthetic regardless of its claim status. Preserve contradictory evidence links. Anonymous feedback does not establish a relationship or confirmed customer status.

Discovery records capture expectations. Usage snapshots and financial records hold measurements. Signals, segments and proposed actions are separate from customer status. Memory records are chronological summaries. Knowledge nodes point to relative POSIX paths under a future knowledge root. Edges use open relationship names such as `uses_feature` and `resolved_by`. Paths are descriptive and no files are loaded.

Simulations always carry `claim_status: "hypothetical"` and `projected_metrics`. Only executed interventions may carry observed metrics or outcomes. Metric keys use snake_case. Use explicit unit names for numeric metrics and money objects for cash. Keep projections out of measured records.

A null network authorization grants no permission. A recommendation, an approved draft, a delivered message and an attributed commission are separate records or states. No workflow runs in this contract layer. Entities without their own origin field inherit provenance from the containing fixture or response.
