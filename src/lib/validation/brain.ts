import type { Entry } from "../data/adapters";

export function brokenLink(entry: Entry, records: Map<string,Entry>) {
  const valid = (kind: string, id: string) => {
    const target = records.get(kind + ":" + id);
    return target && (target.data.data_origin === "synthetic") === (entry.data.data_origin === "synthetic");
  };
  if (entry.kind === "evidence") {
    if (!valid("source", entry.data.source_id)) return "broken_source";
    const source = records.get("source:" + entry.data.source_id);
    if (entry.data.research && source?.kind === "source" &&
      entry.data.research.source_url !== source.data.url) return "source_url_mismatch";
    if (entry.data.customer_id && !valid("customer",entry.data.customer_id)) return "broken_customer";
    if (entry.data.contradicting_evidence_ids.some(id => !valid("evidence",id))) return "broken_contradiction";
  }
  if (entry.kind === "customer" && entry.data.company_id && !valid("company",entry.data.company_id))
    return "broken_company";
  if ("evidence_ids" in entry.data && entry.data.evidence_ids.some(id => !valid("evidence",id)))
    return "broken_evidence";
}
