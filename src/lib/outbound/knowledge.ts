import { z } from "zod";
import { brainRoot } from "../knowledge/manifest";
import { read } from "../knowledge/filesystem";
import { EntityIdSchema as id, TextSchema } from "../../types/common";
import type { Network, Opportunity } from "../../types/outbound";

const Node = z.strictObject({ id, kind: TextSchema, label: TextSchema, links: id.array() });
export const Graph = z.record(id, Node);
export function graph(d: Network, rows: Opportunity[]) {
  const nodes: z.infer<typeof Graph> = {};
  function node(key: string, kind: string, label: string) {
    if (!Object.hasOwn(nodes, key)) nodes[key] = { id: key, kind, label, links: [] };
    return key;
  }
  function join(a: string, b: string) {
    for (const [x, y] of [
      [a, b],
      [b, a],
    ])
      if (!nodes[x].links.includes(y)) nodes[x].links.push(y);
  }
  for (const s of d.employees) node(s.employee_id, "employee", s.display_name ?? s.employee_id);
  for (const r of rows) {
    const p = node(r.prospect_id, "prospect", r.company_name);
    const action = node(r.recommendation.recommendation_id, "recommendation", r.decision);
    join(p, action);
    if (r.recommended_sender) join(action, r.recommended_sender.employee_id);
    if (r.segment_id) {
      join(
        p,
        node(
          r.segment_id,
          "segment",
          d.prospects.find((x) => x.prospect_id === p)?.industry ?? "Unknown",
        ),
      );
      for (const k of r.pattern_ids) join(r.segment_id, node(k, "success_pattern", k));
    }
    for (const k of r.risks) join(p, node("risk_" + k, "risk", k));
    if (r.use_case_id)
      join(p, node("public_use_" + r.use_case_id, "public_precedent", r.use_case_title!));
  }
  for (const e of d.evidence) node(e.evidence_id, "synthetic_evidence", e.claim);
  for (const l of d.relationships) {
    join(l.prospect_id, node(l.relationship_id, "relationship", l.relationship_type));
    join(l.relationship_id, l.employee_id);
    for (const k of l.evidence_ids) join(l.relationship_id, k);
  }
  for (const s of d.buying_signals) {
    join(s.prospect_id, node(s.signal_id, "buying_signal", s.description));
    for (const k of s.evidence_ids) join(s.signal_id, k);
  }
  for (const o of d.outreach) {
    join(o.prospect_id, node(o.outreach_id, "outreach", o.delivery_status));
    join(o.outreach_id, o.employee_id);
  }
  for (const p of d.prospects) for (const e of p.evidence_ids) join(p.prospect_id, e);
  return Graph.parse(nodes);
}
export function neighbors(key: string, depth = 1) {
  id.parse(key);
  z.int().min(0).max(2).parse(depth);
  const all = Graph.parse(read(brainRoot(process.cwd()), "indexes/outbound.json"));
  const queue = [{ key, level: 0 }],
    seen = new Set<string>(),
    result = [];
  while (queue.length && result.length < 20) {
    const { key: k, level } = queue.shift()!;
    if (seen.has(k) || !Object.hasOwn(all, k)) continue;
    seen.add(k);
    const { kind, label, links } = all[k];
    result.push({ id: k, kind, label, level });
    if (level < depth)
      for (const child of links.slice(0, 20)) queue.push({ key: child, level: level + 1 });
  }
  return result;
}
