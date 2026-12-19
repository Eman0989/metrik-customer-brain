import { afterEach, beforeEach, expect, test, vi } from "vitest";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { ingest, inspect, prepare, rebuild } from "@/lib/data/ingestion";
import { createBrain } from "@/lib/knowledge/retrieval";
import { publish } from "@/lib/knowledge/manifest";
import { read, safePath } from "@/lib/knowledge/filesystem";
import { EvidenceResponseSchema, KnowledgeEdgeSchema, KnowledgeNodeSchema } from "@/types";

let root: string, input: string, base: string;
const time = "2026-03-01T00:00:00Z";
const row = {evidence_id:"one",claim:"Test credit use",topics:["Credits"],extracted_at:time,
  complaint_topics:["Billing"],features:["Test feature"],success_patterns:["Test pattern"],
  contradicting_evidence_ids:["two"],unknown_attribute:"retained"};
const source = {source_id:"s",title:"Test only",source_type:"other",retrieved_at:time,data_origin:"public_research"};
const fixture = {research:{sources:[{...source,evidence:[row]}]}};
beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(),"metrik-"));
  input = path.join(root,"input");
  base = path.join(root,"metrik-brain");
  fs.mkdirSync(input);
  fs.writeFileSync(path.join(input,"source.json"),JSON.stringify(fixture));
  fs.writeFileSync(path.join(input,"other.csv"),
    "evidence_id,source_id,claim,data_origin,extracted_at,sentiment\ntwo,s,Opposite test claim,public_research,"+time+",mixed");
  fs.writeFileSync(path.join(input,"demo.md"),"```json\n"+JSON.stringify({
    sources:[{...source,source_id:"demo",data_origin:"synthetic",evidence:[
      {evidence_id:"three",claim:"Test only",extracted_at:time}]}]})+"\n```");
  ingest(root,input);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.resetModules();
  fs.rmSync(root,{recursive:true,force:true});
});

test("nested JSON, CSV and Markdown preserve claims, nullable values and provenance", () => {
  const b = createBrain(root);
  expect(b.getManifest()).toMatchObject({total_sources:2,total_evidence:3,total_customers:0});
  expect(b.getEvidenceById("one")).toMatchObject({customer_id:null,claim_status:"unknown",supporting_excerpt:null});
  expect(b.getSourceById("s").retrieval_date).toBe(time);
  expect(b.searchEvidence("test").total).toBe(2);
  expect(b.getEvidenceByOrigin("synthetic").items[0].evidence.evidence_id).toBe("three");
  expect(JSON.stringify(read(root,"data/processed/viktor/input.json"))).toContain("unknown_attribute");
  expect(fs.readFileSync(path.join(input,"source.json"),"utf8")).toBe(JSON.stringify(fixture));
});

test("identical imports and index rebuilds preserve every manifest hash and timestamp", () => {
  const before = createBrain(root).getManifest();
  expect(ingest(root,input)).toEqual(before);
  expect(rebuild(root)).toEqual(before);
  const result = prepare(inspect(input));
  expect(publish(root,result.entries,result.report,true)).toEqual(before);
  fs.writeFileSync(path.join(base,"indexes/by_topic.json"),"{}");
  expect(() => publish(root,result.entries,result.report,true)).toThrow(/Integrity/);
});

test("quarantines malformed files and broken references with reasons", () => {
  fs.writeFileSync(path.join(input,"broken.json"),"{");
  fs.writeFileSync(path.join(input,"bad.json"),JSON.stringify({...row,source_id:"missing",
    evidence_id:"bad",data_origin:"public_research"}));
  expect(ingest(root,input).quarantined_records).toBe(2);
  expect(read(root,"data/quarantine/records.json")).toMatchObject([{reason:"invalid_file"},{reason:"broken_source"}]);
});

test("contradictions remain accessible both ways and graph endpoints resolve", () => {
  const b = createBrain(root);
  expect(b.getRelatedEvidence("two").items[0].evidence.evidence_id).toBe("one");
  expect(b.getRelatedEvidence("one").items[0].citation.source_id).toBe("s");
  const nodes = KnowledgeNodeSchema.array().parse(read(base,"relationships/nodes.json"));
  const ids = new Set(nodes.map(n => n.node_id));
  for (const edge of KnowledgeEdgeSchema.array().parse(read(base,"relationships/edges.json"))) {
    expect(ids.has(edge.source_node_id) && ids.has(edge.target_node_id)).toBe(true);
  }
  for (const kind of ["complaint","feature","success_pattern"] as const) {
    const node = b.getNodesByType(kind).items[0];
    expect(b.getNeighbors(node.node_id).items[0].node_type).toBe("evidence");
    expect(b.getLinkedEvidence(node.node_id).items[0].evidence.evidence_id).toBe("one");
  }
});

test("filters and pages before loading individual claims", () => {
  const b = createBrain(root);
  expect(b.getEvidenceBySentiment("mixed").total).toBe(1);
  expect(b.getEvidenceBySource("s",{limit:1,page:2}).items[0].evidence.evidence_id).toBe("two");
  const paths = read(base,"indexes/paths.json") as Record<string,string>;
  fs.unlinkSync(path.join(base,paths["evidence:two"]));
  expect(b.getEvidenceByTopic("CREDITS").items[0].citation.source_id).toBe("s");
  expect(() => b.getEvidenceById("two")).toThrow(/Missing knowledge document/);
  expect(() => b.getEvidenceById("not_found")).toThrow(/Unknown evidence/);
  expect(() => b.getEvidenceById("../outside")).toThrow();
});

test("blocks symlink escapes and input/output overlap", () => {
  fs.symlinkSync(input,path.join(base,"escape"));
  expect(() => safePath(base,"escape/other.csv")).toThrow(/Symbolic/);
  expect(() => ingest(root,base)).toThrow(/overlaps/);
});

test("GET validates Part 2 envelopes, aliases, isolation and pagination", async () => {
  vi.resetModules();
  vi.spyOn(process,"cwd").mockReturnValue(root);
  const {GET} = await import("@/app/api/evidence/route");
  const call = (query:string) => GET(new Request("http://localhost/api/evidence?"+query));
  const result = EvidenceResponseSchema.parse(await call("source=s&q=test&page=2&limit=1").json());
  expect(result.meta.pagination).toEqual({page:2,page_size:1,total:2});
  expect(result.data?.[0].evidence_id).toBe("two");
  expect((await call("data_origin=synthetic").json()).data[0].evidence_id).toBe("three");
  expect((await call("topic=credits&filters[source_id]=s").json()).data).toHaveLength(1);
  for (const query of ["page=0","sentiment=bad","limit=101","q=a&q=b","unexpected=x"]) {
    const response = call(query);
    expect(response.status).toBe(400);
    expect(EvidenceResponseSchema.parse(await response.json()).success).toBe(false);
  }
});

test("switching input retires previous documents without changing input files", () => {
  const b = createBrain(root);
  const old = b.getNodesByType("evidence").items.find(n => n.label === "three")!;
  const replacement = path.join(root,"replacement");
  fs.mkdirSync(replacement);
  fs.writeFileSync(path.join(replacement,"source.json"),JSON.stringify(source));
  ingest(root,replacement);
  expect(b.getManifest().total_evidence).toBe(0);
  expect(() => b.getNodeById(old.node_id)).toThrow();
  expect(fs.existsSync(path.join(base,old.relative_file_path))).toBe(false);
  expect(fs.existsSync(path.join(input,"demo.md"))).toBe(true);
});

test("customer lookup resolves only explicit fixture identities", () => {
  ingest(root,path.resolve("tests/fixtures"));
  const b = createBrain(root);
  expect(b.getEvidenceByCustomer("cus_2",{data_origin:"synthetic"}).items[0].citation.source_id).toBe("src_demo");
  expect(b.getEvidenceByCustomer("cus_2").total).toBe(0);
  expect(b.getEvidenceById("ev_6").customer_id).toBeNull();
});
