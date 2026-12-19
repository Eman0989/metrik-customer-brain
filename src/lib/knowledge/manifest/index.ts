import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import type { Entry } from "../../data/adapters";
import type { prepare } from "../../data/ingestion";
import { SchemaVersionSchema, IsoDateTimeSchema, CountSchema, RelativeFilePathSchema, SourceTypeSchema } from "../../../types";
import { hash, encode, read, safePath, write } from "../filesystem";
import { buildIndexes, documentPath } from "../indexing";

export const ManifestSchema = z.strictObject({
  schema_version: SchemaVersionSchema, knowledge_base_version:z.string().regex(/^[a-f0-9]{64}$/),
  generated_at:IsoDateTimeSchema, total_sources:CountSchema, total_evidence:CountSchema,
  total_customers:CountSchema, total_nodes:CountSchema, total_edges:CountSchema,
  quarantined_records:CountSchema, duplicate_records:CountSchema,
  available_topics:z.array(z.string()), available_source_types:z.array(SourceTypeSchema),
  available_indexes:z.array(z.string()), document_paths:z.array(RelativeFilePathSchema),
  content_hashes:z.record(RelativeFilePathSchema,z.string()), summaries:z.record(RelativeFilePathSchema,z.string()),
  intelligence_manifest:RelativeFilePathSchema.optional(),
  provenance_counts:z.record(z.string(),CountSchema),
});
export type Manifest = z.infer<typeof ManifestSchema>;
type Report = ReturnType<typeof prepare>["report"];
export const brainRoot = (root: string) => safePath(root,"metrik-brain");

export function publish(root: string, entries: Entry[], report: Report, verify = false) {
  const base = brainRoot(root);
  const old = fs.existsSync(safePath(base,"manifest.json")) ? ManifestSchema.parse(read(base,"manifest.json")) : null;
  const version = hash(encode(["brain-v1",entries,report]));
  const time = old?.knowledge_base_version === version ? old.generated_at : new Date().toISOString();
  const { indexes, dates, nodes, edges } = buildIndexes(entries,time);
  const hashes: Record<string,string> = {};
  const summaries: Record<string,string> = {};
  const paths: Record<string,string> = Object.create(null);
  function output(key: string, value: unknown) {
    if (!verify) write(base,key,value);
    const digest = hash(encode(value));
    if (verify && hash(fs.readFileSync(safePath(base,key),"utf8")) !== digest)
      throw Error("Integrity failure: " + key);
    hashes[key] = digest;
  }
  for (const key of ["INDEX.md","company/viktor/overview.md","company/viktor/pricing.json",
    "company/viktor/features.json","company/viktor/integrations.json","company/viktor/changelog.json"]) {
    const file = safePath(base,key);
    if (fs.existsSync(file)) hashes[key] = hash(fs.readFileSync(file,"utf8"));
  }
  const sources = new Set<string>();
  for (const e of entries) {
    const key = documentPath(e);
    output(key,e.data);
    paths[e.kind + ":" + e.id] = key;
    if (e.kind === "source") {
      sources.add(e.data.source_type);
      summaries[key] = e.data.title;
    }
  }
  for (const [name,index] of Object.entries(indexes)) output("indexes/"+name+".json",index);
  output("indexes/dates.json",dates);
  output("indexes/paths.json",paths);
  output("relationships/nodes.json",nodes);
  output("relationships/edges.json",edges);
  for (const n of nodes) output("relationships/nodes/"+n.node_id+".json",n);
  const counts = (index: Record<string,string[]>) =>
    Object.fromEntries(Object.entries(index).map(([k,v]) => [k,v.length]));
  output("evaluation/report.json",{...report, sources_indexed:indexes.by_type.source?.length ?? 0,
    evidence_indexed:Object.keys(dates).length, graph_nodes_created:nodes.length, graph_edges_created:edges.length,
    topics:counts(indexes.by_topic), sentiments:counts(indexes.by_sentiment), provenance:counts(indexes.by_origin) });
  const manifest = ManifestSchema.parse({
    ...(entries.some(e=>e.kind==="source" && e.data.research_source && e.id==="VKT-S001") &&
      fs.existsSync(safePath(base,"research/part1/metrik-brain/manifest.json")) ?
      {intelligence_manifest:"intelligence/part5-manifest.json"} : {}),
    schema_version:"1.0.0", knowledge_base_version:version, generated_at:time,
    total_sources:indexes.by_type.source?.length ?? 0, total_evidence:Object.keys(dates).length,
    total_customers:indexes.by_type.customer?.length ?? 0, total_nodes:nodes.length, total_edges:edges.length,
    quarantined_records:report.quarantined_records, duplicate_records:report.duplicate_records,
    available_topics:Object.keys(indexes.by_topic).sort(), available_source_types:[...sources].sort(),
    available_indexes:[...Object.keys(indexes),"dates","paths"].sort(),
    document_paths:Object.keys(hashes).sort(), content_hashes:hashes, summaries, provenance_counts:counts(indexes.by_origin),
  });
  if (verify) {
    if (encode(old) !== encode(manifest)) throw Error("Invalid manifest or stale knowledge snapshot");
  } else {
    // Retire only unchanged generated documents from the previous snapshot.
    // Hand-authored files and the raw import directory are never moved.
    for (const key of old?.document_paths ?? []) {
      if (Object.hasOwn(hashes,key) || !/^(?:sources\/[a-z_]+|customers|company\/records|evidence|relationships\/nodes)\/(?:[a-z_]+_)?[a-f0-9]{64}\.json$/.test(key)) continue;
      const file = safePath(base,key);
      if (!fs.existsSync(file)) continue;
      const digest = hash(fs.readFileSync(file,"utf8"));
      if (digest !== old?.content_hashes[key]) throw Error("Modified generated document: "+key);
      const archive = safePath(root,"data/processed/viktor/archive/"+digest+"/"+key);
      fs.mkdirSync(path.dirname(archive),{recursive:true});
      fs.renameSync(file,archive);
    }
    write(base,"manifest.json",manifest);
  }
  return manifest;
}
