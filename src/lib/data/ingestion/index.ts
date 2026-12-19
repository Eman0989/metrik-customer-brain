import fs from "node:fs";
import { inspectViktor, researchPath } from "../adapters/viktor";
import path from "node:path";
import { z } from "zod";
import { adapt, unpack, type Candidate, type Entry } from "../adapters";
import { filesIn, decode } from "../readers";
import { fingerprint, review } from "../deduplication";
import { brokenLink } from "../../validation/brain";
import { hash, write, read } from "../../knowledge/filesystem";
import { publish } from "../../knowledge/manifest";

type Input = { file: string; sha256: string; rows: Candidate[]; error?: string };
type Issue = { file: string; row: number; reason: string; fields?: string[]; raw?: unknown };

export function inspect(input: string): Input[] {
  return filesIn(input).map(filename => {
    const file = path.relative(input,filename);
    const bytes = fs.readFileSync(filename,"utf8");
    const sha256 = hash(bytes);
    try {
      const rows = unpack(decode(filename,bytes.replace(/^\uFEFF/,"")));
      if (!rows.length) throw Error("Empty input");
      return { file, sha256, rows };
    } catch (error) {
      return { file, sha256, rows: [], error: String(error) };
    }
  });
}

export function prepare(files: Input[]) {
  const records = new Map<string,Entry>();
  const locations = new Map<string, Omit<Issue,"reason">>();
  const rejected: Issue[] = [];
  const duplicates: Issue[] = [];
  for (const file of files) {
    if (file.error) rejected.push({ file: file.file, row: 0, reason: "invalid_file", fields: [file.error] });
    file.rows.forEach((candidate,i) => {
      const loc = { file: file.file, row: i+1, raw: candidate.raw };
      try {
        const entry = adapt(candidate);
        const key = entry.kind + ":" + entry.id;
        const prior = records.get(key);
        if (prior) {
          if (fingerprint(prior) === fingerprint(entry)) duplicates.push({ ...loc, reason: "exact_duplicate" });
          else rejected.push({ ...loc, reason: "conflicting_id" });
          return;
        }
        records.set(key,entry);
        locations.set(key,loc);
      } catch (error) {
        if (error instanceof z.ZodError) {
          rejected.push({ ...loc, reason: "schema_invalid",
            fields: error.issues.map(issue => issue.path.join(".") + ":" + issue.code) });
        } else if (error instanceof Error && ["synthetic_mismatch","source_mismatch"].includes(error.message)) {
          rejected.push({ ...loc, reason: error.message });
        } else throw error;
      }
    });
  }
  // Removing a broken target can invalidate another row, including a cycle.
  let changed = true;
  while (changed) {
    changed = false;
    for (const [key,entry] of records) {
      const reason = brokenLink(entry,records);
      if (reason) {
        rejected.push({ ...locations.get(key)!, reason });
        records.delete(key);
        changed = true;
      }
    }
  }
  const entries = [...records.values()];
  const mappings = entries.map(e => {
    const { file, row } = locations.get(e.kind + ":" + e.id)!;
    return { file, row, kind: e.kind, original_id: e.original, canonical_id: e.id, sha256: fingerprint(e) };
  });
  const report = {
    files_inspected: files.length, records_discovered: files.reduce((n,f) => n + (f.error ? 1 : f.rows.length),0),
    records_imported: entries.length, records_rejected: rejected.length, duplicate_records: duplicates.length,
    quarantined_records: rejected.length, review: review(entries),
    contradictions: entries.flatMap(e => e.kind === "evidence"
      ? e.data.contradicting_evidence_ids.map(id => [e.id,id]) : []),
    issues: rejected.map(({row,reason,fields}) => ({row,reason,fields: reason === 'invalid_file' ? undefined : fields})),
  };
  return { entries, report, mappings, rejected, duplicates };
}

export function ingest(root: string, input: string) {
  if (path.resolve(input) === path.resolve(root,researchPath))
    return rebuild(root,inspectViktor(root));
  const source = fs.realpathSync(input);
  for (const dir of ["metrik-brain","data/processed","data/quarantine"]) {
    const target = path.resolve(fs.realpathSync(root),dir);
    if ([source,target].some((base,i) => {
      const rel = path.relative(base,i ? source : target);
      return rel === "" || (!rel.startsWith(".."+path.sep) && rel !== "..");
    })) throw Error("Input overlaps generated output");
  }
  const files = inspect(source);
  if (!files.length) throw Error("No input files");
  return rebuild(root, files);
}

export function rebuild(root: string, files = read(root,"data/processed/viktor/input.json") as Input[]) {
  const result = prepare(files);
  write(root,"data/quarantine/records.json",result.rejected);
  write(root,"data/processed/viktor/mappings.json",result.mappings);
  write(root,"data/processed/viktor/duplicates.json",result.duplicates);
  write(root,"data/processed/viktor/input.json",files);
  return publish(root,result.entries,result.report);
}
