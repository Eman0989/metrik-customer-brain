# Customer consultant demo

POST /api/chat uses the [existing transport](../src/lib/integrations/chat-transport.ts) and [shared types](../src/types/chat.ts). No new dependencies or UI changes. See the [Part 6 guide](part6-chat-integration.md) for provider configuration and SDK streaming. The default mode remains internal_analyst.

## Switch modes safely

Pass the following selection into chatTransport for the consultant. Use a fresh chat ID and empty message list whenever switching mode or scope. Clear the previous text, activity, suggestions and citations. Cancel any open stream before switching. The adapter also trims prior history on a mode change.

```ts
import { chatTransport } from "@/lib/integrations/chat-transport";
const transport = chatTransport(() => ({
  mode: "customer_consultant",
  synthetic_demo: true,
  dataset_scope: "preview_v2"
}));
```

The following request was verified against the compiled route.

```json
{"mode":"customer_consultant","synthetic_demo":true,"dataset_scope":"preview_v2","messages":[{"role":"user","content":"Can my current plan support 20 employees?"}]}
```

All four fields are required for the consultant. selected_customer_id may be omitted or set to C1. The server binds C1, rejects other selections with 404, and returns 400 for segment selection, missing demo opt-in or another dataset. The consultant discards earlier free-text turns and current_page. The adapter may carry a previous_target_users integer into a percentage follow-up. This is a hypothetical assumption. A conversation_id is an opaque correlation ID only. Place no secrets or business information in it.

The analyst continues to accept the original request shape. Omit consultant-only fields there.

```json
{"mode":"internal_analyst","dataset_scope":"preview_v2","messages":[{"role":"user","content":"Compare Cedar Studio and Atlas Works on credit usage, active users and task success. Give percentages and a concise next step."}]}
```

## Actual responses

These JSON captures contain the submitted request, HTTP status and parsed SSE events in order. All three final examples returned HTTP 200 and live_ai.

| Request | Validated output |
|---|---|
| [What should my company automate first?](examples/part6-5/onboarding-recheck.json) | Meeting preparation, recurring reporting and competitor research. Public precedents VKT-E037, VKT-E040 and VKT-E034. |
| [Can my current plan support 20 employees?](examples/part6-5/capacity-recheck.json) | Hypothetical 112,000 credits against 40,000 available. Shortfall 72,000. |
| [Compare Cedar Studio and Atlas Works](examples/part6-5/comparison.json) | Both used 70% with 5 of 20 active. Technical success was 96% and 32%. Business outcomes remain unverified. |

The initial [onboarding](examples/part6-5/onboarding.json) and [capacity](examples/part6-5/capacity.json) captures illustrate deterministic_fallback. The original validator recorded NO_VERIFIED_RESULT. It did not preserve the raw model output. Offline debugging reproduced false positives with ordinary phrases such as “billing period”. The revised validator also distinguishes blocked, empty and unverified numerical responses.

## Render events

Read AI SDK UI message v1 SSE. Start with data-trace. Upsert data-activity by event_id as tools run and finish. Show display_label and status. Customer prose is buffered for safety checks before text-delta delivery. Render as plain text. Handle data-citation, data-action and data-status before finish. Display a synthetic demo badge independently of inference mode. The status mode is live_ai, deterministic_fallback or unavailable. Never show an interrupted response as confirmed.

Only link to supplied source_url values. Customer references stay within the C1 demo view. Public references describe precedents, never C1 history. Distinguish usage, estimates and simulations by source_type. Treat any public reports as examples. Do not fetch an internal analyst profile, timeline or financial endpoint for customer citations.

Use VIEW_MY_USAGE, VIEW_MY_WORKFLOWS, START_ONBOARDING, VIEW_MY_PLAN, SIMULATE_MY_CAPACITY and REVIEW_VALUE for local navigation only. COPY_WORKFLOW_PROMPT includes a prompt and refs containing C1 and the workflow key. Require a deliberate user click. The suggested plan has days 1, 2, 3, 5, 7 and 14. It creates no schedules and makes no retention promises.

## Estimates and guardrails

For an optional monthly estimate, include the following estimate property in a consultant request with a user message asking for ROI.

```json
{"estimate":{"manual_minutes":60,"review_minutes":15,"monthly_runs":10,"hourly_cost_cents":4000,"monthly_subscription_cents":10000}}
```

The customer-supplied hypothetical labour equivalent is $300 per month. After the supplied subscription cost, the estimate is $200 net and 200% return. A zero denominator yields unknown return. Cash savings, realised benefits and output acceptance are unknown. Ask for all five inputs when missing. The equivalent supported text form is “60 minutes manual, 15 minutes to review, 10 runs per month, $40 per hour, $100 per month”.

The server selects restricted reads based on the request category. It passes a normalised question and selected safe fields to the shared model. No raw customer history, analyst tools, arbitrary paths or graph access are provided. The seven reads are myProfile, myUsage, myValue, myWorkflows, myPlan, myCapacity and productGuidance. Outside supported categories the assistant can ask for clarification or decline. No workflow-specific spend, retries, configured workflows or realised outcomes are available for this fixture.

This is an unauthenticated synthetic demo. The separate analyst demo is still accessible. Before adding private data require authenticated tenant and role enforcement across every endpoint, including citations, exports, history and the analyst route. A client mode or ID cannot serve as authentication.

## Decision policy audit

The existing precedence still controls actions. Restrictions win, unresolved cancellations require investigation, and recovery requires a matching original blocker, verified release chronology and explicit clearance. Failures with repeated retries still take precedence over expansion. Missing decisive evidence remains an investigation. Healthy accounts without capacity need can remain monitored or have repeatable work documented.

The signal engine now recognises active failure, retry and abandonment signals even when categorised differently. It excludes expired, hypothetical and unknown signal claims from current conflicts. Conflicting productive and failure or churn evidence prompts investigation. A negative contribution suppresses expansion signals. Capacity review requires a projected shortfall. Recent low adoption with productive usage receives onboarding support during the configurable first 14 days. The window is a demonstration assumption. Existing contact restrictions and stable rule ordering remain intact.

Run npm run test -- tests/part6-5 for the [15-question dataset](../tests/part6-5/questions.json), controlled provider checks and policy regressions. None of these tests requires an API key.
