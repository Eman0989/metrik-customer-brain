# Part 5 integration for Maciej

Load [the v3 snapshot](../src/mocks/metrik-intelligence-v3.json) for offline demos. Existing v2 fields remain available. Join data.part5.accounts by customer_id within preview_v2. The other keys are segments, success_patterns, negative_icp, recurring and public_reference. Keep public_reference visually separate from account measurements. Regenerate with `npm run brain:part5`.

## Live reads

Pass dataset_scope explicitly and include it in cache keys. preview_v2 contains 24 synthetic preview accounts. synthetic contains 14 separate fixtures. public_research contains published evidence. internal_telemetry has no connected feed. Never fall back to another scope for empty results. Legacy requests keep their existing defaults. Check success and error before consuming data. Check meta.dataset_scope on each response. List pagination uses page and limit (default 20, maximum 100).

All links below open JSON captured from compiled GET handlers with HTTP 200 and checked scope and success fields.

| GET request | Response and use |
|---|---|
| /api/customers/C1/value?dataset_scope=preview_v2 | [Cedar Studio](examples/part5/preview_v2-customers-C1-value.json) includes value, matrix, time_to_value, diagnosis and contribution basis |
| /api/customers/C2/value?dataset_scope=preview_v2 | [Compare equal consumption](examples/part5/preview_v2-customers-C2-value.json) |
| /api/customers/C1/workflows?dataset_scope=preview_v2 | [Three suggestions](examples/part5/preview_v2-customers-C1-workflows.json) with prerequisites, first steps, success measures and sources |
| /api/intelligence/retention?dataset_scope=public_research | [Stay and leave themes](examples/part5/public_research-intelligence-retention.json), optionally filter by direction=stay or direction=leave |
| /api/use-cases?dataset_scope=public_research | [Published examples](examples/part5/public_research-use-cases.json), optionally filter by industry=Agency |
| /api/segments?dataset_scope=preview_v2 | [Reverse ICP](examples/part5/preview_v2-segments.json) |
| /api/segments?dataset_scope=preview_v2&segment_type=negative_icp | [Investigations](examples/part5/preview_v2-negative-icp.json) |
| /api/intelligence/success-patterns?dataset_scope=preview_v2 | [Cohort comparisons](examples/part5/preview_v2-intelligence-success-patterns.json) |
| /api/intelligence?dataset_scope=public_research | [Public candidates and evidence](examples/part5/public_research-intelligence.json) |
| /api/customers/C1?dataset_scope=preview_v2 | [Customer plus part5](examples/part5/preview_v2-customers-C1.json) |
| /api/recommendations?dataset_scope=preview_v2&customer_id=C1 | [Existing recommendation with additional context](examples/part5/preview_v2-recommendations.json) |

The [full example directory](examples/part5/) also covers customers, memory, evidence and intelligence across scopes. GET /api/overview?dataset_scope=preview_v2 returns

```json
{"success":true,"data":{"customer_count":24,"prospect_count":1,"signal_count":null,"currency":"USD","money_unit":"cents","active_count":19,"cancelled_count":5,"active_mrr":622000,"cancelled_last_paid_revenue":168000},"error":null,"meta":{"dataset_scope":"preview_v2","schema_version":"1.0.0","data_origins":["synthetic"],"source_ids":[],"pagination":null}}
```

## Interpretation

Display HIGH_VALUE for verified outcomes or strong recurring, accepted work, MODERATE_VALUE for partial benefit, LOW_VALUE for friction without demonstrated benefit, MIXED_VALUE for conflicting indicators and INSUFFICIENT_EVIDENCE when unresolved. Always show value_evidence_type alongside it. MEASURED_VALUE, REPORTED_VALUE, INFERRED_VALUE and UNKNOWN_VALUE distinguish the basis of the assessment. Confidence is qualitative. Show missing_information and limitations. A legacy expansion recommendation can coexist with unknown value.

Rates use percentage points. Matrix low consumption is below 20%, high begins at 70%. Preserve null as unavailable, including elapsed days without dated signup and milestones. Format USD cents once at display. Keep cancelled historical payments separate from active MRR. Preview contribution depends on supplied cost coverage. Vendor contribution cannot establish customer ROI.

Ranked cohorts require at least three financially matched accounts and 75% coverage. Compare matched revenue and contribution in a common currency and period. An unranked group lacks comparable data. Negative ICP suggests investigation before exclusion. Industry mix confounds the synthetic comparison.

Keep evidence IDs and source URLs visible. Public examples may reflect selection bias and overlapping claims. Counts do not estimate market prevalence or churn probability. Workflow suggestions are hypothetical. Never present them as observed customer behaviour.
