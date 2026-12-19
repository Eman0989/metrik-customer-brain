# Part 7 • Employee-led outbound

Use [the v4 snapshot](../src/mocks/metrik-outbound-v4.json) offline. It preserves every v3 field, including the original small network and draft O1. For the expanded view use only data.part7. Do not concatenate the two networks. All identities, authorisations, relationships, opportunities and outreach are synthetic. Public use cases are separate precedents. No real employee authorised network access.

## 1. Render the opportunity list

Start with data.part7.ranked_opportunities or [the ranked API sample](examples/part7/ranked.json). Key opportunities by prospect_id. Join employees and prospects on their IDs. Display decision first, then recommended_sender, reasons, why_now, matched, missing, contradictions, risks, components and confidence. Treat null as unknown. Do not resort globally by score. Only CONTACT permits draft generation. Show permission and contact_status on the detail page. An existing pending draft blocks further contact even when the previous profile status still says uncontacted.

Join evidence_ids to data.part7.evidence. Use precedent_ids to find supporting_evidence_ids in data.part5.public_reference.use_cases. Show a public precedent separately from the prospect's own event. Join segment_id and pattern_ids to data.part5.segments and success_patterns. The historical comparison is descriptive only. No prospect outcome is used as input.

## 2. Live contracts

All six handlers return the existing success, data, error and meta envelope. Scope defaults to preview_v2 with synthetic origin. Optional dataset_scope=preview_v2 and data_origin=synthetic are the only supported values. Unsupported scope and unknown fields give 400, missing references 404 and blocked or duplicate operations 409. GET list defaults are page=1, page_size=20, maximum 100. Pass filters directly as query parameters. For normal lists use sort_order=asc or desc with the sort fields below.

| Endpoint | Contract and example |
|---|---|
| GET /api/employees | [EmployeesResponse](examples/part7/employees.json), filter department, sort by display_name or employee_id |
| GET /api/prospects?page_size=50 | [ProspectsResponse](examples/part7/prospects.json), filter company_id and contact_status, sort by display_name or prospect_id |
| GET /api/prospects?view=ranked&decision=CONTACT | [RankedResponse](examples/part7/ranked.json), optional decision and paging. The example contains all decisions. |
| GET /api/prospects/P7 | [ProspectDetailResponse](examples/part7/P7.json) includes the opportunity, prospect, connections, signals, synthetic evidence and outreach |
| GET /api/outreach | [OutreachListResponse](examples/part7/history.json), filter prospect_id and employee_id, sort by created_at or outreach_id |
| POST /api/outreach/generate | [GenerateOutreachResponse](examples/part7/generate.json), pending and unsent |
| POST /api/outreach/approve | [ApproveOutreachResponse](examples/part7/approve.json), approved and still unsent |

Use [the Part 7 TypeScript schemas](../src/types/outbound.ts) with [existing API contracts](../src/types/api.ts) and [chat parts](../src/types/chat.ts). The default employee and prospect lists intentionally return the strict canonical shapes. The detail and ranked views expose additional fields.

```ts
import { RankedResponse, ProspectDetailResponse } from "@/types/outbound";
import { GenerateOutreachResponseSchema, ApproveOutreachResponseSchema } from "@/types/api";

const ranked = RankedResponse.parse(await (await fetch("/api/prospects?view=ranked&decision=CONTACT")).json());
const detail = ProspectDetailResponse.parse(await (await fetch("/api/prospects/P7")).json());
```

## 3. Generate, review and approve

All POST bodies are strict JSON with Content-Type application/json. Select the live recommendation and assigned employee. The demo accepts email, linkedin or message as channel labels only. The first request reserves the company. Use the returned outreach_id. Static previews have no reservation. Do not retry a conflict with another employee.

```json
{"prospect_id":"P7","employee_id":"E3","recommendation_id":"out_P7","channel":"email"}
```

Display the actual returned message, sender and evidence. Only after a deliberate human approval click POST a body like this to /api/outreach/approve.

```json
{"outreach_id":"draft_b6fab1bd9b6fd0eb198cd896"}
```

Refresh the opportunity list and [outreach state](examples/part7/after-approval.json). Approval rechecks assignment, signal validity, policy and the reviewed draft. Approved records retain delivery_status=draft and sent_at=null. A [409](examples/part7/duplicate.json) indicates that the operation was blocked. Historical simulated sent records and O1 cannot be reapproved.

The local demo uses a frozen clock at 2026-12-19T12:00:00Z and atomic single-company files in the OS temporary directory shared by local workers. An approved unsent draft retains ownership. That directory can be cleared by the OS. There is no multi-host persistence, production authentication or verified reviewer identity. Do not use for production. The clock, store and provider are injectable for testing.

## 4. Ask Metrik

Use internal_analyst with dataset_scope=preview_v2. The outbound tool offers targets, prospect, sender, similar, avoid, contacted, draft and neighbors. A lookup can include id or a company query. VIEW_PROSPECT carries [prospect_id]. An outbound DRAFT_OUTREACH has [prospect_id, employee_id, recommendation_id]. Existing customer draft actions keep their earlier two references. Chat previews never reserve an opportunity. Use the POST action after deliberate review to create a pending record. The customer consultant cannot invoke this tool.

```json
{"mode":"internal_analyst","dataset_scope":"preview_v2","messages":[{"role":"user","content":"Which employee should introduce Viktor to Harbour Advisory?"}]}
```

Draft facts and copy come from controlled templates. METRIK_OUTBOUND_AI defaults to disabled. When explicitly enabled with a configured provider, the generation endpoint lets the existing model select one of three reviewed endings. It receives workflow title, relationship description and the options only. Invalid choices and errors fall back to the default. No provider is needed for offline use. The normal live analyst chat still uses its existing provider settings. No channel sends messages.

## 5. Scoring and review policy

See [config](../src/config/outbound.ts) and [pure engine](../src/lib/outbound/engine.ts). These are configurable hackathon heuristics. Scores are not probabilities. Only present measurements enter weighted means.

- Fit is rounded 100 × matched weight / known weight. Ranked cohort industry has weight 30, observed size 10, workflow title 15, automation need 15, team 10, integration prerequisites 10, industry applicability of use case 10. Need uses a shared word longer than four characters in the workflow title or suggested workflow. A ranked cohort establishes industry similarity. Public examples supply workflow suitability. No size comparison exists in the current preview. An unranked industry is unknown. A score of 100 only describes the available comparisons.
- Relationship is a sum. Former colleague 25, previous customer 20, mutual contact 12, shared employer 8, shared education 6, existing connection 5, other 4. Add 20 for documented collaboration, 20 for interaction within 30 days or 10 within 180, 15 for relevance, 10 for an offered introduction and 10 for available or 4 for limited. Missing inputs block selection. Permission, authorisation, evidence, activity, ownership and availability are hard checks. Break ties by employee ID.
- Signals must have dated support, a known quality tier, permitted claim status, matching prospect evidence, observation and detection no later than the clock, and a future expiry. Contradictions trigger investigation. Prefer highest relevance, then newest observation, then signal ID. Signal strength equals relevance. Timing is rounded 100 × remaining lifetime / total lifetime. Commercial potential is a supplied synthetic pre-sale rubric, never realised customer revenue.
- Base score rounds the weighted mean of known values using fit 35, relationship 25, signal 20, potential 10 and timing 10. Missing fit leaves score null. Subtract each distinct risk once, floored at zero. Capability gap 25, unsupported requirement 25, onboarding 8, incompatible workflow 20, resource inefficiency 10. Product friction alone cannot establish poor fit.
- Confidence is separate. Round known fit dimensions / 7 × quality factor to two decimals. High is 1, medium 0.75 and low 0.35. No supported signal, verified profile evidence or eligible sender means zero actionable coverage. Missing component values remain null.
- CONTACT requires score ≥70, fit ≥65, sender ≥50, current relevance ≥50, coverage and confidence ≥0.60 and clear safeguards. Restrictions, prior contact, active drafts and conflicting ownership override the score. Unverified identity, missing decisive fields, unsupported requirements, contradictions or unavailable senders require investigation. Missing fresh signals alone lead to monitoring. Sort CONTACT, INVESTIGATE, MONITOR and DO_NOT_CONTACT, then descending score and stable prospect ID.

## 6. Demo walkthrough

| Prospect | Expected review |
|---|---|
| [Juniper Brief](examples/part7/P2.json) | CONTACT, 91. Lina has an offered introduction. |
| [Harbour Advisory](examples/part7/P3.json) | CONTACT, 92. Omar scores 90 versus Ben at 41. |
| [Orchid Agency](examples/part7/P4.json) | DO_NOT_CONTACT. Already contacted. |
| [Beacon Collective](examples/part7/P5.json) | DO_NOT_CONTACT. Explicit restriction. |
| [Arc Consulting](examples/part7/P6.json) | MONITOR despite 94. Signals expired. |
| [Canvas & Co](examples/part7/P7.json) | CONTACT, 95. Previous collaboration and manual reporting pain. |
| [Delta Logic](examples/part7/P8.json) | Lina is available when the first contact is unavailable. |
| [Elm Merchants](examples/part7/P9.json) | INVESTIGATE. Conflicting project signals. |

## 7. Authorised export adapter and rebuild

[stageConnections](../src/lib/outbound/adapter.ts) accepts a parsed JSON object and a separate trusted grant with matching employee_id, authorisation_ref and allowed=true. Example staging input follows.

```json
{"employee_id":"E3","authorisation_ref":"example_grant","connections":[{"prospect_id":"P7","relationship_type":"former_colleague","last_interaction":null,"context":null,"evidence_id":"example_proof"}]}
```

The adapter rejects duplicates and mismatched grants. Rows remain review_required with permitted=null. It neither creates network permissions nor imports records automatically. No scraping exists. Future real ingestion must authenticate grants, resolve identities, verify evidence and record contact permissions separately.

Run npm run brain:part7 for the v4 snapshot and example responses in an isolated store. Run npm run brain:index and npm run brain:validate to rebuild and verify the graph and export. The graph is a static snapshot with two-hop, 20-node retrieval. Query current outreach separately for local reservations. Run npm run test -- tests/part7 for offline tests.
