import fs from "node:fs";
import { z } from "zod";
import { hash, read, safePath } from "../../knowledge/filesystem";
import type { Candidate, Raw } from "./index";

export const researchPath = "metrik-brain/research/part1/metrik-brain";
const inventory = "company/viktor/source_inventory.json";
const evidence = "company/viktor/evidence.json";
const categories = new Map([
  ["official","official_documentation"], ["case_studies","case_study"],
  ["interviews","interview"], ["independent","other"], ["competitors","other"],
]);

function sourceRow(row: Raw): Candidate {
  const {source_type, publication_date_precision, access_status} = row;
  return {kind:"source",raw:{
    ...row, source_type:categories.get(String(source_type)) ?? source_type,
    limitations:[row.limitations], data_origin:"public_research",
    research_source:{source_type,publication_date_precision,access_status},
  }};
}

function evidenceRow(row: Raw): Candidate {
  const {source_url,publication_date,retrieval_date,evidence_type,source_locator,
    conflict_group,review_reference,confirmed_churn,synthetic} = row;
  return {kind:"evidence",raw:{
    ...row, claim:row.observation, topic_tags:[row.topic], claim_status:"reported",
    data_origin:"public_research", customer_id:null, extracted_at:null,
    research:{source_url,publication_date,retrieval_date,evidence_type,source_locator,
      conflict_group,review_reference,confirmed_churn,synthetic},
    // DATA_QUALITY.md explicitly identifies the per-seat versus shared billing conflict.
    contradicting_evidence_ids:row.evidence_id === "VKT-E052" ? ["VKT-E004"] : [],
  }};
}

// Read exactly two canonical tables. Never walk the output tree or ingest CSV mirrors.
export function inspectViktor(root: string) {
  const dir = safePath(root,researchPath);
  const manifest = z.object({
    project:z.literal("METRIK"), version:z.literal("0.1.0"), synthetic_record_count:z.literal(0),
    canonical_source_inventory:z.literal(inventory), canonical_evidence:z.literal(evidence),
    source_count:z.int(), evidence_count:z.int(),
    files:z.array(z.object({path:z.string(),sha256:z.string()})),
  }).parse(read(dir,"manifest.json"));
  return [inventory,evidence].map(file => {
    const bytes = fs.readFileSync(safePath(dir,file),"utf8");
    const sha256 = hash(bytes);
    if (manifest.files.find(item => item.path === file)?.sha256 !== sha256)
      throw Error("Research checksum mismatch: "+file);
    const raw = z.array(z.record(z.string(),z.unknown())).parse(JSON.parse(bytes));
    const expected = file === inventory ? manifest.source_count : manifest.evidence_count;
    if (raw.length !== expected) throw Error("Research count mismatch: "+file);
    const rows = raw.map(file === inventory ? sourceRow : evidenceRow);
    return {file:researchPath+"/"+file,sha256,rows};
  });
}
