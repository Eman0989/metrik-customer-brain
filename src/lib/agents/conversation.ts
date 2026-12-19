import { bindDemo } from "../consultant/policy";
import type { Turn } from "@/types/chat";
import { metrikDemoV2 } from "@/mocks/preview-v2";
import { customers } from "./tools/accounts";
import { getReverseICP } from "../knowledge/part5/tools";
export function context(turn: Turn) {
  if (turn.mode === "customer_consultant") {
    const safe = bindDemo(turn);
    const question = safe.messages[0].content;
    return {
      turn: safe,
      named: [],
      question,
      greeting: /^(hello|hi|hey|thanks)[.! ]*$/i.test(question),
    };
  }
  const directory = customers(turn.dataset_scope);
  if (turn.selected_customer_id && !directory.some((c) => c.customer_id === turn.selected_customer_id))
    throw Error("INVALID_CUSTOMER");
  if (turn.selected_segment_id) {
    const legacy =
      turn.dataset_scope === "preview_v2"
        ? metrikDemoV2.data.segments.find((s) => s.segment_id === turn.selected_segment_id)
        : undefined;
    const segment = getReverseICP({ scope: turn.dataset_scope }).find(
      (s) => s.segment_id === turn.selected_segment_id || s.segment_name === legacy?.segment_name,
    );
    if (!segment) throw Error("INVALID_SEGMENT");
    turn = { ...turn, selected_segment_id: segment.segment_id };
  }
  const question = turn.messages.at(-1)!.content;
  const match = (text: string) =>
    directory.filter(
      (c) =>
        text.toLowerCase().includes(c.display_name.toLowerCase()) ||
        text.split(/[^\w-]/).includes(c.customer_id),
    );
  const named = match(question);
  const previous = turn.messages
    .slice(0, -1)
    .reverse()
    .map((m) => match(m.content))
    .find((rows) => rows.length);
  const id =
    named.length === 1
      ? named[0].customer_id
      : (turn.selected_customer_id ?? (previous?.length === 1 ? previous[0].customer_id : undefined));
  return {
    turn: { ...turn, selected_customer_id: id },
    named,
    question,
    greeting: /^(hello|hi|hey|good morning|thanks|thank you)[.! ]*$/i.test(question),
  };
}
export type Context = ReturnType<typeof context>;
export function prompt({ turn }: Context) {
  return JSON.stringify({
    ...turn,
    conversation_id: undefined,
    messages: turn.messages.slice(-7).map((m, i, arr) => ({
      ...m,
      content: i === arr.length - 1 ? m.content : m.content.slice(0, 600),
    })),
  });
}
