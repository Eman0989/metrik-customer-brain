import { CompanySchema } from "../../types";
import { searchEvidence } from "../knowledge/retrieval";
import { ResearchGroupSchema } from "../../types/intelligence";

// Reviewed thematic annotations for the supplied Viktor snapshot. IDs are citations,
// never account identifiers. Version differences are distinct from contradictions.
const themes = {
  pricing_and_credits:[1,2,3,4,5,6,9,13,15,16,29,38,39,40,41,42,43,44,52],
  product_capabilities:[8,11,18,19,20,21,22,23,27,28,47],
  customer_satisfaction:[38,39,40,41,42,43,44,45,46],
  technical_friction:[38,43,45],
  integration_limitations:[20,38,43,44,45],
  product_adoption:[31,32,33,34,35,36,37,44,46],
  reported_customer_success:[31,32,33,34,35,36,37,39,40],
  reported_complaints:[38,39,40,41,42,43,44,45],
  potential_churn_signals:[41,45],
  expansion_opportunities:[31,32,34,35],
  customer_use_cases:[31,32,33,34,35,36,37,39,40,48,49,58],
  product_limitations:[7,10,12,14,16,17,43,44],
};

// The vendor case catalogue names these organizations explicitly. A case
// reference does not establish a current subscription or identify a user.
export function reportedCompanies() {
  const cases = searchEvidence("",{topic:"case_studies",limit:100}).items;
  const names = ["Element Turf","helloBill","TWL","True Classic","Hampton","AlphaSignal","O8"];
  return cases.flatMap(({evidence:e})=>{
    const name=names.find(n=>e.claim.startsWith(n+" "));
    if (!name || !["vendor_selected_case","incentivized_case"].includes(e.research?.evidence_type ?? "")) return [];
    return [CompanySchema.parse({company_id:"case_"+e.evidence_id,name,domain:null,industry:null,
      company_size:null,country:null,business_model:null,products:null,integrations:null,pricing_model:null,
      evidence_ids:[e.evidence_id],data_origin:"public_research"})];
  });
}

export function researchIntelligence() {
  const all: ReturnType<typeof searchEvidence>["items"] = [];
  for (let page=1; ; page++) {
    const result = searchEvidence("",{data_origin:"public_research",page,limit:100});
    all.push(...result.items);
    if (all.length >= result.total || !result.items.length) break;
  }
  return Object.entries(themes).flatMap(([name,numbers]) => {
    const ids = new Set(numbers.map(n=>"VKT-E"+String(n).padStart(3,"0")));
    const rows = all.filter(x => ids.has(x.evidence.evidence_id));
    if (!rows.length) return [];
    const count = (s:string) => rows.filter(x=>x.evidence.sentiment===s).length;
    const sources = new Map(rows.map(x=>[x.citation.source_id,x.citation]));
    const hypothesis = ["potential_churn_signals","expansion_opportunities"].includes(name);
    return [ResearchGroupSchema.parse({
      name, claim_status:hypothesis ? "hypothetical" : "reported",
      evidence_count:rows.length, unique_source_count:sources.size,
      positive:count("positive"),negative:count("negative"),mixed:count("mixed"),neutral:count("neutral"),
      evidence_ids:rows.map(x=>x.evidence.evidence_id),source_ids:[...sources.keys()],
      source_urls:[...new Set(rows.flatMap(x=>x.citation.url ? [x.citation.url] : []))],
      contradictions:all.flatMap(({evidence:e})=>e.contradicting_evidence_ids
        .filter(id=>ids.has(id)||ids.has(e.evidence_id)).map(id=>[e.evidence_id,id])),
      conflict_groups:[...new Set(rows.flatMap(x=>x.evidence.research?.conflict_group ? [x.evidence.research.conflict_group] : []))],
      limitations:[...new Set(["Overlapping observations, not prevalence or account telemetry.",
        ...(hypothesis ? ["Hypothesis only. No account outcome or commercial intent established."] : []),
        ...rows.flatMap(x=>x.citation.limitations ?? [])])],
    })];
  });
}
