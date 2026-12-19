# Ask Metrik integration

Use [the validated transport](../src/lib/integrations/chat-transport.ts) with [MetrikMessage, ChatInput, Citation, Activity and Action](../src/types/chat.ts). No UI changes are required on the server. Use the existing npm lockfile with npm ci. Tested with ai 7.1.15, @ai-sdk/openai 4.0.141 and Zod 4.6.7. The adapter uses the AI SDK transport directly and requires no React-specific dependency.

## Server setup

Set one configuration in the project's ignored .env.local and restart npm run dev. Keep credentials on the server. Direct OpenAI is the default. Select a model with streaming and function calling. See [model capabilities](https://developers.openai.com/api/docs/models/gpt-5.4-mini) and [SDK tool calling](https://ai-sdk.dev/docs/ai-sdk-core/tools-and-tool-calling).

```dotenv
AI_PROVIDER=openai
OPENAI_API_KEY=<server key>
OPENAI_MODEL=gpt-5.4-mini
```

Alternatively use the Gateway with an explicitly chosen model and key.

```dotenv
AI_PROVIDER=gateway
AI_GATEWAY_API_KEY=<gateway key>
AI_GATEWAY_MODEL=openai/gpt-5.4-mini
```

No automatic billing failover occurs. Missing credentials enable limited deterministic answers. No key is required for build or tests. A user turn may trigger multiple billable model steps. Only send public or synthetic inputs. This demo lacks authentication and durable per-user quotas.

## Requests

POST /api/chat with Content-Type application/json. Include dataset_scope on every turn. Use preview_v2 for the 24 dashboard fixtures, synthetic for the separate 14 profiles, public_research for public Viktor evidence. Public workflow precedents carry their own scope. Changing scope should start a fresh chat with cleared selection and history. The only mode is internal_analyst.

For a local live smoke test, run this from a second terminal after starting Next. Check data-status for live_ai, a completed portfolio event, a financial citation and $6,220 active monthly revenue. A fallback response does not verify connectivity.

```sh
curl -N -X POST 'http://localhost:3000/api/chat' -H 'Content-Type: application/json' --data '{"dataset_scope":"preview_v2","current_page":"overview","messages":[{"role":"user","content":"Use portfolio mrr only. What is our current active MRR?"}]}'
```

Each line below is a separate request. The examples cover customer selection, comparison, research and simulation follow-up.

```jsonl
{"dataset_scope":"preview_v2","selected_customer_id":"C1","current_page":"customers","messages":[{"role":"user","content":"What should this customer automate first?"}]}
{"dataset_scope":"preview_v2","messages":[{"role":"user","content":"Compare Cedar Studio and Atlas Works."}]}
{"dataset_scope":"public_research","messages":[{"role":"user","content":"Which complaints appear in the public evidence?"}]}
{"dataset_scope":"preview_v2","conversation_id":"tab-7","selected_customer_id":"C1","messages":[{"role":"user","content":"What happens if Cedar Studio expands to 20 active users?"},{"role":"assistant","content":"The hypothetical projection is 112000 credits."},{"role":"user","content":"What happens with 20% optimisation?"}]}
```

Pass selected_segment_id for a scoped cohort. Preview segment aliases such as S1 are resolved to canonical cohorts. IDs use letters, digits, underscores and hyphens up to 120 characters. current_page accepts letters, digits, underscores, slashes and hyphens up to 80 characters. The body limit is 24 KiB. Send 1–10 user and assistant text messages up to 2000 characters each, ending with a user message. The model receives at most seven messages with earlier entries clipped to 600 characters. Client assertions are untrusted. conversation_id provides correlation only. Store state in the current tab and pass the last confirmed selection back on follow-ups. No shared server history exists.

## Consuming the stream

```ts
import { chatTransport } from "@/lib/integrations/chat-transport";
import type { ChatInput, MetrikMessage } from "@/types/chat";

export async function ask(
  id: string, messages: MetrikMessage[], selection: Omit<ChatInput,"messages">,
  signal: AbortSignal,
) {
  const transport = chatTransport(() => selection);
  return transport.sendMessages({
    chatId: id, messages, trigger: "submit-message",
    messageId: undefined, abortSignal: signal,
  });
}
```

Read the returned stream with getReader(). The adapter sends only text and validates the request. The raw protocol is [AI SDK UI message SSE](https://ai-sdk.dev/docs/ai-sdk-ui/stream-protocol), version v1. A response starts with start and concludes with finish and the SSE terminator. Use AbortController.abort() on cancellation.

| Part | Handling |
|---|---|
| data-trace | Keep trace_id for debugging. Use conversation_id and dataset_scope to associate the response with a tab. |
| data-activity | Upsert by event_id. Render display_label, status and completed duration. Completed operations include result_count and newly attached evidence_ids. Show failed lookups as failures. |
| text-start, text-delta, text-end | Append delta as plain text. The server buffers complete lines. Disable automatic links and raw HTML. |
| data-citation | Render the title and explanation. Allow only the provided source_url or resolve customer_id, record_ref and evidence_id within dataset_scope. Label synthetic evidence, public precedents and hypothetical simulations separately. |
| data-action | Show the readable label and require user interaction. Validate refs against the indicated scope when navigating. |
| data-status | Use mode to label live_ai, deterministic_fallback or unavailable. Surface code when provided. Keep selected_customer_id if present. Avoid a live badge until confirmed. |
| error | Show a retry option. Treat an incomplete stream as interrupted. |

VIEW_CUSTOMER, VIEW_WORKFLOWS and OPEN_SIMULATOR carry a customer ID. VIEW_EVIDENCE carries an evidence ID. COMPARE_CUSTOMERS carries two customer IDs. VIEW_SEGMENT carries a cohort ID. REVIEW_RECOMMENDATION and DRAFT_OUTREACH carry customer and recommendation IDs. These are navigation hints only. Nothing is sent or executed.

## Errors and limits

HTTP 400 covers INVALID_REQUEST and UNSUPPORTED_SCOPE. Unknown selected customers and segments return 404. REQUEST_LIMIT uses 413 for size and 429 for the process-wide 60 requests per minute guard. Read error.code before opening the stream. Once streaming starts, data-status.code may be MISSING_CREDENTIALS, MISSING_MODEL, INVALID_PROVIDER, PROVIDER_FAILURE, TIMEOUT, TOOL_FAILURE or NO_VERIFIED_RESULT. Fallback handles a subset of questions. An interrupted partial answer should be discarded. Greetings need no model or tools.

Investigations allow six SDK steps, ten tool invocations, two loaded skills, graph depth two, eight graph rows and a 25-second model deadline. SDK retries are disabled. The six read-only tools are library, accounts, portfolio, research, graph and simulate. Operational activity excludes raw arguments, prompts and reasoning.

## Verification

Run npm run test -- tests/part6. The [15 questions](../tests/part6/questions.json) check deterministic routing, expected answer fragments, numerical results, provenance and uncertainty. Separate SDK mocks exercise multi-step tools, provider errors, isolation and injection handling. These checks do not measure live answer accuracy. The direct OpenAI smoke test covered only synthetic monthly recurring revenue. Gateway billing and live Gateway inference remain untested.
