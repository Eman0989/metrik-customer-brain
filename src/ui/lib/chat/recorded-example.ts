import { randomUUID } from "node:crypto";
import questions from "@ui/mocks/metrik-demo-questions.json";
import type { Turn } from "@ui/types/chat";

const normalise = (text: string) => text.trim().replace(/\s+/g, " ").toLowerCase();

export function recordedEvents(turn: Turn, conversation: string, trace: string): Record<string, unknown>[] {
  const question = turn.messages.at(-1)?.content ?? "";
  const capture = questions.find(q =>
    q.request.mode === turn.mode &&
    q.dataset_scope === turn.dataset_scope &&
    normalise(q.prompt) === normalise(question) &&
    (!turn.selected_customer_id || q.bound_customer_id === turn.selected_customer_id) &&
    !turn.selected_segment_id
  );
  const events: Record<string, unknown>[] = [
    {type:"start", messageId:randomUUID()},
    {type:"data-trace", data:{trace_id:trace, conversation_id:conversation, dataset_scope:turn.dataset_scope}},
    {type:"text-start", id:"text-1"}
  ];
  const answer = capture
    ? `Recorded example · ${capture.capture_kind}\n\n${capture.expected_answer}`
    : "No recorded example matches this question and scope.";
  for (const delta of answer.match(/[\s\S]{1,80}/g) ?? []) events.push({type:"text-delta", id:"text-1", delta});
  events.push({type:"text-end", id:"text-1"});
  if (capture) {
    for (const citation of capture.evidence_references) {
      events.push({type:"data-citation", id:citation.citation_id, data:citation});
    }
  }
  events.push({
    type:"data-status",
    data:{mode:"deterministic_fallback", code:capture ? "RECORDED_EXAMPLE" : "NO_VERIFIED_RESULT",
      ...(capture ? {capture_kind:capture.capture_kind} : {})}
  }, {type:"finish"});
  return events;
}
