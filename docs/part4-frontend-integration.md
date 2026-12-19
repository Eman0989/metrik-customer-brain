# METRIK Part 4 integration for Maciej

Run `npm run dev` from METRIK. All examples below are GET requests. The [public](examples/part4/public_research/) and [synthetic](examples/part4/synthetic/) folders contain full JSON responses from the same contracts. Copy either folder into a frontend mock directory to work offline. For TypeScript, import response schemas from `@/types` and parse the JSON before branching on success.

## Origin selection

Omitting data_origin selects public_research. Select synthetic explicitly on every demo request, including detail and memory. Reset cached selections on origin changes and include the origin in cache keys. Public research contains 58 claims, 39 sources and seven named case-study organizations. It contains no linked customer accounts. Other origins currently have empty collections. Never treat a reported company as an authorized contact.

| Working requests | Response and filters |
|---|---|
| `/api/overview` | Account and current signal counts. Prospect data is unavailable. |
| `/api/customers?data_origin=synthetic&customer_status=active` | Customer list. Also filters by industry. Sort by customer_id, display_name or signup_date. |
| `/api/customers/demo_A?data_origin=synthetic` | Existing detail fields and analysis with metrics, projection, classification, profitability, limitations and missing information. |
| `/api/customers/demo_A/memory?data_origin=synthetic` | Events ordered oldest first. Filter by event_type. Sort by timestamp or event_id. |
| `/api/signals?data_origin=synthetic&customer_id=demo_B` | Current inferred signals. Also filters by signal_category or prospect_id. Sort by detected_at or confidence. |
| `/api/intelligence` | Knowledge nodes, edges, sources, research groups and reported_companies. Demo graph covers the original fixtures only. |
| `/api/recommendations?data_origin=synthetic&action=EXPAND` | One current decision per account. Also filters by customer_id or prospect_id. Sort by created_at or confidence. |
| `/api/evidence?topic=pricing&limit=1` | Evidence with research metadata. Filter by source_id, sentiment, customer_id, topic or q. Sort by observed_at or extracted_at. |

Lists accept page (one-based), page_size or limit (1–100, default 20), sort_by and sort_order (asc or desc). Use direct filters or filters[field]. Invalid queries return 400. An absent customer, including a synthetic ID in public mode, returns 404. Both use the typed error envelope. Successful empty lists have total 0. The detail and memory public example files capture this intentional 404 for demo_A.

## Actual overview responses

`GET /api/overview`

```json
{"success":true,"data":{"customer_count":0,"prospect_count":null,"signal_count":0},"error":null,"meta":{"schema_version":"1.0.0","data_origins":["public_research"],"source_ids":[],"pagination":null}}
```

`GET /api/overview?data_origin=synthetic`

```json
{"success":true,"data":{"customer_count":14,"prospect_count":null,"signal_count":24},"error":null,"meta":{"schema_version":"1.0.0","data_origins":["synthetic"],"source_ids":["src_demo"],"pagination":null}}
```

Compare [demo A detail](examples/part4/synthetic/detail.json), [current recommendations](examples/part4/synthetic/recommendations.json) and [public group citations](examples/part4/public_research/intelligence.json). Measurement-only scenarios have measurement_ids and may have no source_ids. Never attach a public source to fill that gap.

## Units and display

- Null means unavailable. Render it as unknown. Do not convert it to false, zero or a negative assessment. Show missing_information and explanations beside unavailable measures.
- Rates are percentage points. Active users divided by expected users gives adoption. Adoption gap is expected minus active users. Consumption compares credits used with the same period's allowance. Credits per active user and per successful task are credit units. The latest discovery effective at period start supplies intent. Allowance disagreement prevents capacity comparisons.
- Projected consumption scales credits per active user to expected users. Capacity is projected consumption divided by allowance times 100. Show the hypothetical label. For demo_A the results are 25% adoption, 15 users short, 70% consumption, 5,600 credits per active user, 112,000 projected credits and 280% projected capacity.
- Success, failure, retry and abandonment divide by attempts. Retries can overlap terminal states. Acceptance divides accepted outputs by generated outputs. Workflow adoption is the percentage of distinct intended workflow names found among recurring workflows. Recurring usage counts distinct workflow names. Complexity is descriptive where supplied. There are no calibrated complexity weights.
- Financial values are integer minor units with one currency per statement. Total revenue includes subscription and additional revenue. Variable costs combine infrastructure, support and other variable costs. Contribution subtracts these from revenue. Margin is contribution divided by nonzero revenue times 100. Financial completeness is the fraction of five amount fields and currency present. Latest financial and usage periods are independent. Never infer costs from published plan prices.
- Confidence is input coverage or null, never a churn probability. Telemetry coverage uses five measured rates. Complete verification and explicit restrictions have direct support. Technical completion and acceptance do not establish realized business value. History retains existing reports, recommendations and interventions. New suggestions are inferred and never executed.

## Demonstration policy and refresh

Thresholds and precedence are in src/config/intelligence.ts. These assumptions require calibration. Low adoption is below 50%. High consumption starts at 70% and low consumption is below 20%. Review failure at 25%, retries at 30%, abandonment at 15%, using at least ten attempts. Productive use requires at least 90% task success and 80% acceptance with at least five outputs. Two recurring workflows support replication. A 30% active-user decline requires adjacent equal-duration observations and supporting friction or a sufficiently supported complaint.

Restrictions take precedence, followed by conflicts, negative contribution, technical friction, cancellation checks, supported decline, insufficient evidence, onboarding, expansion, replication and monitoring. Recovery requires the same blocker, a later release, verification and no remaining blockers. Actionable recommendations require review. No communication is sent.

Research themes are a reviewed mapping to this snapshot's evidence IDs. Themes overlap. Churn and expansion themes are hypotheses. Counts include mixed reports and selected cases and cannot establish market frequency. Review the mapping when research changes.

Run `npm run brain:index` to rebuild profiles from existing fixtures and the processed snapshot. Run `npm run brain:benchmark` to regenerate the eight-scenario report and seven new endpoint examples. Evidence examples are captured from the existing compiled handler. No research reimport is required. See [benchmark](part4-benchmark.md).
