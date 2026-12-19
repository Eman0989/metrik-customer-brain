import type { ChatScope } from "@/types/chat";
import { safePath, read } from "../../knowledge/filesystem";
import { createBrain } from "../../knowledge/retrieval";
import { KnowledgeNodeSchema } from "@/types/knowledge";
import { z } from "zod";
export const brain = (scope: ChatScope) =>
  createBrain(scope === "synthetic" ? safePath(process.cwd(), "demo") : process.cwd(), false);
const base = safePath(process.cwd(), "metrik-brain");
const index = (name: string) => read(base, "indexes/" + name + ".json") as Record<string, string[]>;
const lookup = (map: Record<string, string[]>, key: string) => (Object.hasOwn(map, key) ? map[key] : []);
export function traverse(scope: ChatScope, key: string, depth: number) {
  const prefix = scope === "public_research" ? "public_" : scope + "_";
  const nodes = z
    .array(KnowledgeNodeSchema)
    .parse(read(base, "relationships/part5_nodes.json"))
    .filter((n) => n.node_id.startsWith(prefix));
  const byId = new Map(nodes.map((n) => [n.node_id, n]));
  const adj = index("part5_adjacency"),
    byEvidence = index("part5_by_evidence");
  const b = brain(scope);
  const baseNode = (id: string) =>
    scope !== "preview_v2" && /^\w+_[a-f0-9]{64}$/.test(id) && !id.startsWith(prefix);
  const pending = [
    key,
    prefix + key,
    ...lookup(byEvidence, key),
    ...(scope === "public_research" ? lookup(index("by_evidence"), key) : []),
    ...nodes
      .filter(
        (n) =>
          n.node_id.startsWith(prefix + key + "_") || n.label.toLowerCase().includes(key.toLowerCase()),
      )
      .map((n) => n.node_id),
  ]
    .slice(0, 12)
    .map((id) => ({ id, d: 0 }));
  const seen = new Set<string>(),
    rows = [];
  while (pending.length && rows.length < 8 && seen.size < 32) {
    const { id, d } = pending.shift()!;
    if (seen.has(id)) continue;
    seen.add(id);
    let n = byId.get(id);
    if (!n && baseNode(id)) {
      try {
        n = b.getNodeById(id);
      } catch {
        continue;
      }
    }
    if (!n) continue;
    rows.push({
      node_id: id,
      label: n.label,
      type: n.node_type,
      summary: n.summary,
      evidence_ids: n.evidence_ids.slice(0, 4),
      distance: d,
    });
    if (d < depth) {
      const next = byId.has(id)
        ? lookup(adj, id).filter((k) => byId.has(k))
        : b.getNeighbors(id, { limit: 5 }).items.map((x) => x.node_id);
      for (const child of next.slice(0, 5)) pending.push({ id: child, d: d + 1 });
    }
  }
  return rows;
}
