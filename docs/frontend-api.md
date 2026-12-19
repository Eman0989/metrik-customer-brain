OBSOLETE

# Metrik API contract (frontend and backend)

Version 0.2. Frontend: Maciej. Backend and AI agent: Emaan.

The frontend works today on `data/metrik-demo.json` and a mock chat agent. To switch to the real backend, set two environment variables in the frontend:

- `METRIK_DATA_URL`: URL that returns the dashboard data
- `METRIK_AGENT_URL`: URL of the Ask Metrik agent

## 1. Dashboard data

`GET {METRIK_DATA_URL}`

Returns the same envelope as `data/metrik-demo.json` (schema `0.2-preview`):

```json
{ "success": true, "data": { "customers": [], "usage": [] }, "error": null, "meta": { "schema_version": "0.2-preview" } }
```

Rules:
- Adding fields or arrays is fine without notice.
- Renaming or removing fields, or changing enum values (pillar, action, priority, impact_type, segment_type, event type): tell the other side first and bump `meta.schema_version`.
- Any field can be null. The frontend shows "Missing data".
- Money follows `meta.money_unit` ("cents" means the frontend divides by 100) and `meta.currency`.
- On failure: `{ "success": false, "data": null, "error": { "code": "string", "message": "string" }, "meta": {} }`

### Optional: `data.value_realisation` (for Emaan's Part 5)

Until this array exists, the frontend derives Value Realisation from usage, profitability, evidence and recommendations. When it exists, the frontend shows it instead, per customer:

```json
"value_realisation": [
  {
    "customer_id": "C2",
    "reasons_to_stay": [{ "text": "string", "evidence_ids": ["V1"] }],
    "reasons_to_leave": [{ "text": "68 of 100 tasks fail", "evidence_ids": ["V1"] }],
    "value_indicators": [{ "text": "string", "evidence_ids": [] }],
    "unresolved_friction": [{ "text": "string", "evidence_ids": [] }],
    "workflow_suggestions": [{ "text": "Fix the failing workflow before expanding", "evidence_ids": ["V1"] }],
    "next_actions": [{ "text": "Diagnose failures before discussing expansion.", "evidence_ids": ["V1"] }]
  }
]
```

Every list can be empty. Every `evidence_id` must exist in `data.evidence`.

## 2. Ask Metrik chat

The browser always calls the frontend route `POST /api/chat`. That route uses the mock agent, or forwards the request unchanged to `METRIK_AGENT_URL` when it is set and streams the answer back. The agent therefore needs to accept and return exactly this format.

### Request

```json
{
  "conversation_id": "conv_123",
  "messages": [
    { "role": "user", "content": "Why is Atlas Works flagged?" }
  ],
  "context": {
    "page": "customer",
    "customer_id": "C2",
    "pillar": null
  }
}
```

- `messages`: the full conversation, oldest first. `role` is `user` or `assistant`.
- `context.page`: one of `overview`, `customers`, `customer`, `intelligence`, `reverse-icp`, `outbound`, `simulator`.
- `context.customer_id` and `context.pillar` can be null.

### Response

`Content-Type: application/x-ndjson`, streamed. One JSON object per line:

```
{"type":"text","delta":"Atlas Works uses as many credits as Cedar Studio, "}
{"type":"text","delta":"but 68 of 100 tasks failed and the account loses money."}
{"type":"evidence","items":[{"evidence_id":"V1","customer_id":"C2","label":"68 of 100 tasks failed."}]}
{"type":"actions","items":[{"kind":"navigate","label":"Open Atlas Works","href":"/customers/C2"},{"kind":"ask","label":"Compare with Cedar Studio","question":"Compare Atlas Works with Cedar Studio"},{"kind":"draft_message","label":"Draft note to account owner","text":"Hi, I noticed..."}]}
{"type":"done"}
```

Event types:
- `text`: append `delta` to the answer
- `evidence`: evidence chips. Every `evidence_id` must exist in the data.
- `actions`: buttons. `kind` is `navigate` (needs `href`), `ask` (needs `question`) or `draft_message` (needs `text`).
- `done`: end of the answer
- `error`: `{"type":"error","message":"string"}`

Order: text events first, then evidence and actions (both optional), then done.

The agent never sends anything to customers or prospects. `draft_message` only returns text for a human to edit and approve.