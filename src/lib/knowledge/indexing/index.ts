import type { Entry } from "../../data/adapters";
import { normalize, tokens } from "../../data/normalizers";
import { KnowledgeNodeSchema, KnowledgeEdgeSchema, type KnowledgeNode, type KnowledgeEdge, type NodeType } from "../../../types";
import { hash } from "../filesystem";

export type Posting = Record<string,string[]>;
const table = (): Posting => Object.create(null);
function add(index: Posting, key: string, value: string) {
  const values = index[key] ??= [];
  if (!values.includes(value)) values.push(value);
}

export const nodeId = (kind: string, key: string) => kind + "_" + hash(key);
export function documentPath(e: Entry) {
  const folders = new Map([["official_documentation","official"],["case_study","case_studies"],
    ...["g2","reddit","trustpilot","producthunt","linkedin"].map(k => [k,k] as [string,string])]);
  const dir = e.kind === "source" ? "sources/" + (folders.get(e.data.source_type) ?? "other")
    : e.kind === "company" ? "company/records" : e.kind === "customer" ? "customers" : "evidence";
  return dir + "/" + hash(e.id) + ".json";
}

export function buildIndexes(entries: Entry[], time: string) {
  const indexes = {
    by_source: table(), by_topic: table(), by_customer: table(), by_sentiment: table(),
    by_conflict_group: table(), by_origin: table(), by_claim_status: table(), lexical: table(), related: table(),
    adjacency: table(), by_type: table(), by_evidence: table(),
  };
  const nodes = new Map<string,KnowledgeNode>();
  const edges = new Map<string,KnowledgeEdge>();
  const dates: Record<string,{observed_at: string | null; extracted_at: string | null}> = Object.create(null);
  function node(kind: NodeType, key: string, label: string, file: string, refs: string[]) {
    const id = nodeId(kind,key);
    if (!nodes.has(id)) nodes.set(id,KnowledgeNodeSchema.parse({
      node_id:id, node_type:kind, label, summary:null, relative_file_path:file, evidence_ids:[], updated_at:time,
    }));
    add(indexes.by_type,kind,id);
    for (const ref of refs) {
      const list = nodes.get(id)!.evidence_ids;
      if (!list.includes(ref)) list.push(ref);
      add(indexes.by_evidence,ref,id);
    }
    return id;
  }
  function link(from: string, to: string, type: string, refs: string[], status: KnowledgeEdge["claim_status"] = "unknown") {
    const id = "edge_" + hash(JSON.stringify([from,to,type]));
    edges.set(id,KnowledgeEdgeSchema.parse({ edge_id:id, source_node_id:from, target_node_id:to,
      relationship_type:type, confidence:null, claim_status:status, evidence_ids:refs }));
    add(indexes.adjacency,from,to);
    add(indexes.adjacency,to,from);
  }
  for (const e of entries) {
    const file = documentPath(e);
    if (e.kind === "evidence") continue;
    const label = e.kind === "company" ? e.data.name : e.kind === "customer" ? e.data.display_name : e.data.title;
    const refs = e.kind === "source" ? [] : e.data.evidence_ids;
    const id = node(e.kind,e.id,label ?? e.id,file,refs);
    if (e.kind === "customer" && e.data.company_id)
      link(id,nodeId("company",e.data.company_id),"associated_with",refs);
    for (const ref of refs) link(id,nodeId("evidence",ref),"cites",[ref]);
  }
  for (const e of entries) {
    if (e.kind !== "evidence") continue;
    const d = e.data;
    const id = e.id;
    dates[id] = { observed_at:d.observed_at, extracted_at:d.extracted_at };
    add(indexes.by_source,d.source_id,id);
    if (d.customer_id) add(indexes.by_customer,d.customer_id,id);
    add(indexes.by_origin,d.data_origin,id);
    if (d.research?.conflict_group) add(indexes.by_conflict_group,d.research.conflict_group,id);
    add(indexes.by_claim_status,d.claim_status,id);
    add(indexes.by_sentiment,d.sentiment,id);
    for (const tag of d.topic_tags) add(indexes.by_topic,normalize(tag),id);
    for (const token of tokens([d.claim,d.supporting_excerpt,...d.topic_tags].join(" ")))
      add(indexes.lexical,token,id);
    const file = documentPath(e);
    const from = node("evidence",id,id,file,[id]);
    for (const [kind,key] of [["source",d.source_id],["customer",d.customer_id]] as const) {
      if (!key) continue;
      const target = nodes.get(nodeId(kind,key))!;
      node(kind,key,target.label,target.relative_file_path,[id]);
      link(from,target.node_id,kind === "source" ? "reported_in" : "associated_with",[id],d.claim_status);
    }
    for (const other of d.contradicting_evidence_ids) {
      add(indexes.related,id,other);
      add(indexes.related,other,id);
      link(from,nodeId("evidence",other),"contradicts",[id,other],d.claim_status);
    }
    const tags = { feature:e.tags.features, complaint:e.tags.complaint_topics, success_pattern:e.tags.success_patterns };
    for (const kind of Object.keys(tags) as (keyof typeof tags)[]) {
      for (const label of tags[kind]) {
        const key = d.data_origin + ":" + normalize(label);
        link(from,node(kind,key,label,file,[id]),"mentions",[id],d.claim_status);
      }
    }
  }
  for (const index of Object.values(indexes)) for (const ids of Object.values(index)) ids.sort();
  for (const n of nodes.values()) n.evidence_ids.sort();
  return { indexes, dates, nodes:[...nodes.values()], edges:[...edges.values()] };
}
