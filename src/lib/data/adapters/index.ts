import { z } from "zod";
import { SourceSchema, EvidenceSchema, CompanySchema, CustomerSchema, LabelsSchema } from "../../../types";
import { identifier } from "../normalizers";

export type Raw = Record<string, unknown>;
export type Kind = "source" | "evidence" | "customer" | "company";
export type Candidate = { kind: Kind; raw: Raw; origin?: unknown; parent?: unknown };
const keys = new Map<string, Kind>([
  ["sources","source"], ["source","source"], ["evidence","evidence"], ["claims","evidence"],
  ["customers","customer"], ["customer","customer"], ["companies","company"], ["company","company"],
]);

export function unpack(value: unknown, kind?: Kind, origin?: unknown, parent?: unknown): Candidate[] {
  if (Array.isArray(value)) return value.flatMap(item => unpack(item, kind, origin, parent));
  if (!value || typeof value !== "object") return [{ kind: kind ?? "evidence", raw: { invalid: value } }];
  const raw = value as Raw;
  const inferred = kind ?? keys.get(String(raw.record_type)) ??
    ("claim" in raw || "evidence_id" in raw ? "evidence" :
      "source_type" in raw || "source_id" in raw ? "source" :
      "customer_id" in raw ? "customer" : "company_id" in raw ? "company" : undefined);
  const rows: Candidate[] = inferred ? [{ kind: inferred, raw, origin, parent }] : [];
  if (inferred && inferred !== "source") return rows;
  for (const [key, child] of Object.entries(raw)) {
    if (child === null) continue;
    if (inferred === "source" && !["evidence","claims","records"].includes(key)) continue;
    const type = keys.get(key);
    if (type || ["records","data","export","research"].includes(key)) {
      rows.push(...unpack(child, type, origin === 'synthetic' ? origin : raw.data_origin ?? origin,
        inferred === "source" ? raw.source_id ?? raw.id : parent));
    }
  }
  return rows.length ? rows : [{ kind: "evidence", raw }];
}

const annotations = z.object({
  features: LabelsSchema.default([]),
  complaint_topics: LabelsSchema.default([]),
  success_patterns: LabelsSchema.default([]),
});

export function adapt({ kind, raw, origin, parent }: Candidate) {
  const key = kind + "_id";
  const original = raw[key] ?? raw.id;
  const row: Raw = { ...raw, [key]: identifier(kind, original), data_origin: raw.data_origin ?? origin };
  if (origin === "synthetic" && row.data_origin !== "synthetic") throw Error("synthetic_mismatch");
  const refs = (value: unknown) => Array.isArray(value) ? value.map(id => identifier("evidence", id)) : value;
  const pick = (shape: Raw) => Object.fromEntries(Object.keys(shape).map(k => [k, row[k] === undefined && k !== "research" && k !== "research_source" ? null : row[k]]));
  if (kind === "source") {
    row.publication_date ??= raw.published_at;
    row.retrieval_date ??= raw.retrieved_at;
    const data = SourceSchema.parse(pick(SourceSchema.shape));
    if (data.source_type === "synthetic" && data.data_origin !== "synthetic") throw Error("synthetic_mismatch");
    return { kind, id: data.source_id, data, original } as const;
  }
  if (kind === "evidence") {
    if (parent !== undefined && raw.source_id !== undefined && raw.source_id !== parent) throw Error("source_mismatch");
    row.source_id = identifier("source", raw.source_id ?? parent);
    row.customer_id = identifier("customer", raw.customer_id);
    row.topic_tags ??= raw.topics ?? [];
    row.claim_status ??= "unknown";
    row.sentiment ??= "unknown";
    row.contradicting_evidence_ids = refs(raw.contradicting_evidence_ids ?? []);
    const data = EvidenceSchema.parse(pick(EvidenceSchema.shape));
    return { kind, id: data.evidence_id, data, original, tags: annotations.parse(raw) } as const;
  }
  row.evidence_ids = refs(raw.evidence_ids ?? []);
  if (kind === "customer") {
    row.company_id = identifier("company", raw.company_id);
    row.customer_status ??= "unknown";
    const data = CustomerSchema.parse(pick(CustomerSchema.shape));
    return { kind, id: data.customer_id, data, original } as const;
  }
  const data = CompanySchema.parse(pick(CompanySchema.shape));
  return { kind, id: data.company_id, data, original } as const;
}
export type Entry = ReturnType<typeof adapt>;
