import { MemoryEventSchema, type ClaimStatus } from "../../types";
import { hash } from "../knowledge/filesystem";
import type { Profile } from "./profile-builder";

export function buildTimeline(p:Profile) {
  const events = [...p.memory];
  function add(event_type:string, timestamp:string|null, summary:string, id:string,
    evidence_ids:string[],claim_status:ClaimStatus) {
    // A calendar date does not identify a moment. Keep it on the profile.
    if (!timestamp?.includes("T")) return;
    events.push(MemoryEventSchema.parse({
      event_id:"event_"+hash([p.customer.customer_id,event_type,id,timestamp].join("|")),
      customer_id:p.customer.customer_id,event_type,timestamp,summary,related_entity_ids:[id],
      evidence_ids,claim_status,data_origin:p.data_origin,
    }));
  }
  add("record_created",p.customer.created_at,"Customer record created",p.customer.customer_id,[],"observed");
  add("cancellation",p.customer.cancellation_date,p.customer.reported_cancellation_reason ?? "Cancellation",
    p.customer.customer_id,p.customer.evidence_ids,"observed");
  for (const d of p.discovery) add("discovery",d.discovery_date,"Purchase expectations recorded",d.discovery_id,d.evidence_ids,"reported");
  for (const u of p.usage) add("usage",u.period_end,"Usage period closed",u.snapshot_id,u.evidence_ids,"observed");
  for (const f of p.profitability) add("commercial",f.period_end,"Financial period closed",f.profitability_id,f.evidence_ids,"observed");
  for (const e of p.evidence) add("evidence",e.observed_at ?? e.extracted_at,e.claim,e.evidence_id,[e.evidence_id],e.claim_status);
  for (const s of p.signals) add("signal",s.detected_at,s.description,s.signal_id,s.evidence_ids,s.claim_status);
  for (const r of p.recommendations) add("recommendation",r.created_at,r.reasoning,r.recommendation_id,r.evidence_ids,"inferred");
  for (const i of p.interventions) add("intervention",i.executed_at,i.execution_status,i.intervention_id,i.evidence_ids,"observed");
  if (p.resolution) {
    add("release",p.resolution.released_at,p.resolution.blocker,p.resolution.resolution_id,[],"observed");
    add("verification",p.resolution.verified_at,"Blocker status checked",p.resolution.resolution_id,[],"observed");
  }
  return events.sort((a,b)=>Date.parse(a.timestamp)-Date.parse(b.timestamp) || a.event_id.localeCompare(b.event_id));
}
