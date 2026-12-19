import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { expect, test } from "vitest";
import { inspectViktor, researchPath } from "@/lib/data/adapters/viktor";
import { ingest, prepare, rebuild } from "@/lib/data/ingestion";
import { createBrain } from "@/lib/knowledge/retrieval";
import { EvidenceResponseSchema } from "@/types";
import { GET } from "@/app/api/evidence/route";

const root = process.cwd();
const inputs = inspectViktor(root);
const brain = createBrain(root);

test("inventory and evidence match the two original JSON tables field by field", () => {
  const originals = inputs.map(f => JSON.parse(fs.readFileSync(f.file,"utf8")));
  expect(originals.map(rows => rows.length)).toEqual([39,58]);
  expect(brain.getManifest()).toMatchObject({total_sources:39,total_evidence:58,total_customers:0,
    provenance_counts:{public_research:58},duplicate_records:0,quarantined_records:0});
  for (const row of originals[0]) {
    const source = brain.getSourceById(row.source_id);
    expect(source).toMatchObject({url:row.url,title:row.title,publication_date:row.publication_date,
      retrieval_date:row.retrieval_date,data_origin:"public_research",limitations:[row.limitations],
      research_source:{source_type:row.source_type,access_status:row.access_status,
        publication_date_precision:row.publication_date_precision}});
  }
  for (const row of originals[1]) {
    const {evidence_id,source_id,observation,topic,sentiment,...research} = row;
    const record = brain.getEvidenceById(evidence_id);
    expect(record).toMatchObject({source_id,claim:observation,topic_tags:[topic],sentiment,
      claim_status:"reported",customer_id:null,extracted_at:null,data_origin:"public_research"});
    expect(record.research).toEqual(research);
    expect(brain.getSourceById(source_id).url).toBe(row.source_url);
  }
  expect(brain.getRelatedEvidence("VKT-E004").items[0].evidence.evidence_id).toBe("VKT-E052");
});

test("repeated records are counted once and broken citations fail validation", () => {
  const repeated = prepare([...inputs,...inputs]);
  expect(repeated.entries).toHaveLength(97);
  expect(repeated.duplicates).toHaveLength(97);
  const changed = structuredClone(inputs);
  changed[1].rows[0].raw.source_id = "VKT-S002";
  changed[1].rows[1].raw.sentiment = "invalid";
  changed[1].rows[2].raw.source_id = "absent";
  expect(prepare(changed).rejected.map(row => row.reason).sort())
    .toEqual(["broken_source","schema_invalid","source_url_mismatch"]);
});

test("replacement and reindex preserve the nested research originals", () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(),"viktor-"));
  try {
    const target = path.join(temp,researchPath);
    fs.cpSync(researchPath,target,{recursive:true});
    const first = ingest(temp,target);
    expect(rebuild(temp)).toEqual(first);
    ingest(temp,path.resolve("tests/fixtures"));
    ingest(temp,target);
    for (const file of fs.readdirSync(researchPath,{recursive:true,encoding:"utf8"})) {
      const original = path.join(researchPath,file);
      if (fs.statSync(original).isFile())
        expect(fs.readFileSync(path.join(target,file)).equals(fs.readFileSync(original))).toBe(true);
    }
  } finally { fs.rmSync(temp,{recursive:true,force:true}); }
});

test.each([
  ["topic=pricing&limit=1","VKT-E001","VKT-S001",7],
  ["source=VKT-S023&q=shock","VKT-E039","VKT-S023",1],
  ["topic=reviews&sentiment=negative","VKT-E045","VKT-S026",1],
  ["data_origin=synthetic","ev_1","src_demo",6],
] as const)("evidence GET %s", async (query,id,source,total) => {
  const response = GET(new Request("http://localhost/api/evidence?"+query));
  expect(response.status).toBe(200);
  const body = EvidenceResponseSchema.parse(await response.json());
  expect(body.meta.pagination?.total).toBe(total);
  expect(body.data?.[0]).toMatchObject({evidence_id:id,source_id:source});
  expect(body.meta.source_ids).toContain(source);
  const origin = source === "src_demo" ? "synthetic" : "public_research";
  expect(body.data?.every(row => row.data_origin === origin)).toBe(true);
});

test("public and demo IDs do not cross snapshots", () => {
  expect(brain.searchEvidence("",{source_id:"src_demo"}).total).toBe(0);
  expect(brain.getEvidenceByOrigin("synthetic",{source_id:"VKT-S001"}).total).toBe(0);
  expect(() => brain.getEvidenceById("ev_1")).toThrow();
  expect(() => createBrain(path.join(root,"demo")).getSourceById("VKT-S001")).toThrow();
});
