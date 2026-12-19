import type { Citation, ChatScope, Action } from "@/types/chat";
import { getSupportingEvidence } from "../knowledge/part5/tools";
import { brain } from "./tools/graph";
export function references(scope: ChatScope) {
  const citations = new Map<string, Citation>(),
    actions = new Map<string, Action>();
  function action(type: Action["type"], label: string, refs: string[], s = scope) {
    const key = [type, s, ...refs].join(":");
    if (actions.size < 16) actions.set(key, { type, label, refs, dataset_scope: s });
  }
  function cite(
    kind: string,
    ref: string,
    title: string,
    explanation: string,
    customer_id?: string,
    s = scope,
    evidence_id?: string,
    url?: string | null,
  ) {
    const key = [s, kind, ref].join(":");
    if (citations.size >= 32 || citations.has(key)) return;
    citations.set(key, {
      citation_id: "ref-" + (citations.size + 1),
      record_ref: ref,
      title: title.slice(0, 140),
      source_type: kind,
      dataset_scope: s,
      data_origin: s === "public_research" ? s : "synthetic",
      explanation: explanation.slice(0, 240),
      customer_id,
      evidence_id,
      source_url:
        s === "public_research" && url && /^https?:\/\//i.test(url) && URL.canParse(url)
          ? url
          : undefined,
    });
  }
  function evidence(id: string, s = scope) {
    const [e] = getSupportingEvidence([id], s);
    const src = s === "public_research" && e.source_id ? brain(s).getSourceById(e.source_id) : null;
    cite(
      src?.source_type ?? "evidence",
      id,
      src?.title ?? id,
      e.claim,
      undefined,
      s,
      id,
      src?.url ?? e.url,
    );
    action("VIEW_EVIDENCE", "View evidence", [id], s);
    return e;
  }
  return { citations, actions, action, cite, evidence };
}
