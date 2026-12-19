# Planned API v1

See [Part 4 frontend integration](part4-frontend-integration.md) for all eight implemented GET routes. Other contracts remain planned. See [knowledge retrieval](knowledge-retrieval.md) for wire parameters and provenance defaults. `ApiContracts` in `src/types/api.ts` maps each route key to request and response validators. Append RequestSchema or ResponseSchema to the name below. Omit Schema for the inferred TypeScript type.

| Route | Name | Filter keys | Sort keys |
|---|---|---|---|
| GET /api/overview | Overview | — | — |
| GET /api/customers | Customers | customer_status, industry | customer_id, display_name, signup_date |
| GET /api/customers/[id] | CustomerDetail | — | — |
| GET /api/customers/[id]/memory | CustomerMemory | event_type | timestamp, event_id |
| GET /api/evidence | Evidence | customer_id, source_id, sentiment, topic, data_origin, q | extracted_at, observed_at |
| GET /api/signals | Signals | customer_id, prospect_id, signal_category | detected_at, confidence |
| GET /api/segments | Segments | segment_type | segment_name, sample_size |
| GET /api/intelligence | Intelligence | — | — |
| GET /api/employees | Employees | department | display_name, employee_id |
| GET /api/prospects | Prospects | company_id, contact_status | display_name, prospect_id |
| GET /api/recommendations | Recommendations | customer_id, prospect_id, action | created_at, confidence |
| POST /api/simulate | Simulate | — | — |
| POST /api/outreach/generate | GenerateOutreach | — | — |
| POST /api/outreach/approve | ApproveOutreach | — | — |

## Requests

GET contracts validate normalized objects after URL decoding. Map [id] to the required id field. Lists accept optional page (one-based), page_size (1–100), sort_by, sort_order (asc or desc) and a filters object. Use bracket notation for filter query parameters, e.g. `?page=1&page_size=20&filters[customer_status]=active&sort_by=signup_date&sort_order=desc`. Convert page values to numbers before validation. Overview and intelligence accept empty objects.

POST bodies are JSON. Simulation takes customer_id, scenario_name, assumptions and modified_inputs. Draft generation takes prospect_id, employee_id, recommendation_id and channel. Approval takes outreach_id. Both outreach examples remain unsent drafts. Identity, permission checks and persistence belong to future handlers.

## Responses

Success returns `{ success: true, data, error: null, meta }`. Lists return arrays. Detail combines customer, optional company, discovery, usage and profitability. Overview carries nullable counts. Intelligence carries nodes, edges and sources. POST payloads contain the corresponding simulation or draft.

Failure returns `{ success: false, data: null, error: { code, message, field? }, meta }`. Codes are invalid_request, unauthorized, forbidden, not_found, conflict and internal_error. Use browser-safe messages.

Metadata includes schema_version (1.0.0), data_origins, source_ids and pagination. Successful lists require page, page_size and total in pagination. Other successes use null. Source IDs refer to source records, while evidence_ids identify individual claims. Synthetic metadata must travel with the payload.
