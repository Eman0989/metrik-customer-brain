# METRIK • Controlled demo

## Backend operator

The running server uses the production build on this Mac. Leave port 3000 free. To restart after stopping the existing demo with Ctrl-C, run from Terminal on the backend Mac. The first directory name ends with a space.

```sh
cd "/Users/mac/Desktop/AI video editor "
source "./activate.sh"
cd "08_Engine/metrik"
npm run build
node "scripts/demo.mjs" "$(ipconfig getifaddr en0)"
```

OpenSSL 3 and Node 24 were used. This command starts the loopback backend and a private IPv4 TLS listener on the same port. Use the actual IP it prints. It creates a new pairing folder and credentials each start. The certificate is valid for one day. Privately transfer only demo.crt and demo.token via verified AirDrop or another secure channel to Maciej. No OpenAI key is needed. Stop after the demo. Remove the transferred copies after use. Do not send credentials in chat or commit them. If the hotspot changes, restart and pair again. Allow incoming Node connections only on the trusted demo network.

Verified on the host via both http://127.0.0.1:3001 and https://172.20.10.2:3001. A separate local Next frontend successfully used the latter with the certificate and token. Physical second-laptop connectivity remains to be tested. No Vercel URL has been verified.

## Static and live sources

| View | Static source | Server request when refreshing or interacting |
|---|---|---|
| Customer list, discovery, usage, financials and events | v3 data and data.part5 | GET /api/overview, /api/customers, /api/customers/{id}, /api/customers/{id}/memory, /api/customers/{id}/value, /api/customers/{id}/workflows |
| Patterns and recommendations | v3 data.part5 | GET /api/intelligence, /api/intelligence/retention, /api/intelligence/success-patterns, /api/segments, /api/signals, /api/recommendations, /api/use-cases |
| Research | v3 data.part5.public_reference for curated precedents | GET /api/evidence for the full public collection, filtering and pagination |
| Employee network and prospects | v4 data.part7 only | GET /api/employees, /api/prospects?view=ranked, /api/prospects/{id}, /api/outreach |
| Draft preview and approval states | v4 drafts and earlier Part 7 saved responses | POST /api/outreach/generate and /api/outreach/approve disabled in this demo. Display saved examples as illustrative, with no mutable state or sending |
| Impact and evaluation | v5 data.part8.impact and data.part8.evaluation | GET /api/impact and /api/evaluation return the same frozen Part 8 snapshots. Neither endpoint runs inference. Use part8-5-summary.json for the later audit |
| Scenario inputs | metrik-impact-scenarios.json and accountScenarios | Local recalculation only |
| Ask Metrik | metrik-demo-questions.json for prompts and labelled historical captures | POST /api/chat required for any fresh response, tool activity, citations and contextual follow-up |

Append ?dataset_scope=preview_v2 to the customer and intelligence requests for the 24-account view. The default public customer list is intentionally empty. The demonstration network contains 26 prospects. Keep the 14 separate synthetic profiles separate. Use the earlier handoffs for schemas, filters and full examples. Never append v3 accounts to v4. Do not add conditional amounts to current MRR.

## Chat transport

Use [the example handler](examples/part9/chat-proxy.ts) in Maciej’s frontend only. Keep the backend’s original route. METRIK_AGENT_URL is an origin with no path. The frontend must listen on loopback. Browser requests use relative /api/chat. Same-origin access needs no CORS configuration. Backend calls use server-side fetch. For optional live GET data, fetch from a server component using the same fixed origin and server-only authorization header. Never make a general forwarding route or expose headers to the browser.

Import chatTransport from @/lib/integrations/chat-transport. Set the current mode and scope in the selection function. Start a new conversation and clear rendered text, activities, actions and citations on mode, identity or scope change. Send the original request object from each question without adding null fields. The consultant requires synthetic_demo true and preview_v2. The server binds C1. A selected_customer_id override such as C2 returns 404. Page and selection are absent in the original demo requests. Keep all existing identifiers unchanged.

HTTP POST uses application/json. HTTP 200 returns text/event-stream with x-vercel-ai-ui-message-stream v1. The proxy passes response.body through. Parse the AI SDK UI stream, update activity by event_id, render text-delta as plain text, use data-citation and data-action only for validated navigation, and read data-status before finish and [DONE]. The backend validates model prose before releasing it. One network chunk can contain many events. Use the status mode even when the stored answer differs. DEMO_OFFLINE is expected. Actions never initiate contact automatically.

Check HTTP status before parsing SSE. 400 means invalid request or scope, 401 missing or expired access, 403 disallowed origin or mutation, 404 invalid account, 413 oversized body, 415 wrong content type, 429 rate or concurrency limit, 502 unavailable upstream or deployment login, 503 missing configuration, 504 timeout, 508 proxy loop. On failure retain the question, show the error and offer the labelled recorded answer. Do not replay actions or auto-retry a paid question.

## Scenario editor

```ts
import snapshot from "@/mocks/metrik-impact-scenarios.json"
import { accountScenarios } from "@/lib/profitability/impact"
const result = accountScenarios(snapshot.accounts, {
  ...snapshot.assumptions,
  expanded_price_cents: 45000,
  recovery_probability: 0.25
})
```

All examples are synthetic. All changes are hypothetical. C2 has $300 monthly exposure and −$30 limited contribution. A 20% infrastructure reduction gives $248 infrastructure cost, $32 contribution, 10.67% margin and $62 monthly or $744 annual improvement. C1 moving from $300 to $450 gives $150 incremental monthly or $1,800 annualised. C4’s $300 is historical. The assumed 25% recovery yields $75 monthly only if eligibility is verified. A release listing cannot confirm resolution. Never combine these amounts. Use full precision for 1,000 reviews × 20 minutes saved at $40/hour. Display 333.33 hours, $13,333.33 monthly and $160,000 annual capacity. There is no measured payroll saving. Show null as unknown, never zero.

## Optional protected preview

The backend operator runs npx vercel login, finishes browser authentication, then npx vercel link from the METRIK repository. Confirm the right team and project. In Vercel settings enable preview Deployment Protection and configure Preview environment variables securely. Use AI_PROVIDER=openai, OPENAI_MODEL=gpt-5.4-mini, the existing OPENAI_API_KEY as a sensitive server-only variable, METRIK_REQUIRE_AUTH=1, a separate high-entropy METRIK_DEMO_TOKEN of at least 32 characters, METRIK_READ_ONLY=1, METRIK_OUTBOUND_AI=disabled and METRIK_DEMO_OFFLINE=1 until additional paid use is approved. Run npx vercel deploy without --prod. Do not use an anonymous temporary deployment.

Before sharing, independently verify denied anonymous access, authorised evidence retrieval, both chat scopes, stream completion and denied writes. For a protected Vercel URL only, Maciej’s server may need a project-scoped automation bypass secret in METRIK_VERCEL_BYPASS in addition to the demo token. Never use that bypass on the LAN. Do not expose the frontend proxy publicly. The backend has a 24 KiB chat body limit, 60 requests per minute and four concurrent streams per instance. The provider deadline is 25 seconds, proxy timeout 29 seconds. Instance limits cannot enforce a global budget. Configure platform rate limiting and spend controls before allowing paid inference. No distributed write store or production tenant login is supplied.
