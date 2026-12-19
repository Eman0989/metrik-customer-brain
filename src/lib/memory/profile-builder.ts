import { z } from "zod";
import { CustomerSchema, CompanySchema, DiscoverySchema, UsageSnapshotSchema, ProfitabilitySchema,
  EvidenceSchema, SignalSchema, RecommendationSchema, InterventionSchema, MemoryEventSchema,
  DataOriginSchema, IsoDateTimeSchema, TextSchema, LabelsSchema, EntityIdSchema } from "../../types";

export const ProfileInput = z.object({
  data_origin:DataOriginSchema,customer:CustomerSchema, company:CompanySchema.nullable().default(null),
  discovery:DiscoverySchema.array().default([]),usage:UsageSnapshotSchema.array().default([]),
  profitability:ProfitabilitySchema.array().default([]),evidence:EvidenceSchema.array().default([]),
  signals:SignalSchema.array().default([]),recommendations:RecommendationSchema.array().default([]),
  interventions:InterventionSchema.array().default([]),memory:MemoryEventSchema.array().default([]),
  do_not_contact:z.boolean().nullable().default(null),
  resolution:z.strictObject({resolution_id:EntityIdSchema,blocker:TextSchema,verified_at:IsoDateTimeSchema,
    released_at:IsoDateTimeSchema,remaining_blockers:LabelsSchema.nullable()}).nullable().default(null),
}).superRefine((p,ctx)=>{
  const invalid = (message:string)=>ctx.addIssue({code:"custom",message});
  const c = p.customer;
  if (p.data_origin === "public_research") invalid("Public claims cannot establish account history");
  if (p.company && p.company.company_id !== c.company_id) invalid("Company mismatch");
  for (const row of [c,p.company,...p.discovery,...p.usage,...p.profitability,...p.signals,...p.evidence,
    ...p.memory,...p.recommendations]) {
    if (!row) continue;
    if ("customer_id" in row && row.customer_id !== c.customer_id) invalid("Customer mismatch");
    if (row.data_origin && row.data_origin !== p.data_origin) invalid("Origin mismatch");
  }
  for (const item of p.interventions)
    if (!p.recommendations.some(r=>r.recommendation_id === item.recommendation_id)) invalid("Unknown recommendation");
  const refs = new Set(p.evidence.map(e=>e.evidence_id));
  for (const record of [c,...p.discovery,...p.usage,...p.profitability,...p.signals,...p.memory,...p.recommendations,...p.interventions])
    if (record.evidence_ids.some(id=>!refs.has(id))) invalid("Unresolved evidence");
});

export function buildCustomerProfile(input:unknown) {
  const p = ProfileInput.parse(input);
  const byEnd = (a:{period_end:string},b:{period_end:string})=>Date.parse(a.period_end)-Date.parse(b.period_end);
  p.usage.sort(byEnd);
  p.profitability.sort(byEnd);
  p.discovery.sort((a,b)=>Date.parse(a.discovery_date ?? "0001-01-01")-Date.parse(b.discovery_date ?? "0001-01-01"));
  return {...p,
    complaints:p.evidence.filter(e=>e.sentiment==="negative" && e.claim_status==="reported"),
    reported_successes:p.evidence.filter(e=>e.sentiment==="positive" && e.claim_status==="reported" &&
      e.topic_tags.some(t=>["customer_success","credit_efficiency"].includes(t))),
    observed_outcomes:p.interventions.filter(i=>i.execution_status==="executed" && i.observed_metrics !== null),
  };
}
export type Profile = ReturnType<typeof buildCustomerProfile>;
