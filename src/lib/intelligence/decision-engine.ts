import { precedence } from "../../config/intelligence";
import { RecommendationSchema, type Action } from "../../types";
import { hash } from "../knowledge/filesystem";
import type { Profile } from "../memory/profile-builder";
import { detectSignals } from "./signal-engine";

export function decide(p:Profile, result=detectSignals(p)) {
  const {signals,analysis,conflict,friction,cancelled,asOf,evidence_ids,measurement_ids} = result;
  const has = (name:string)=>signals.some(s=>s.signal_type===name);
  const restricted = result.restricted;
  const rules:Record<typeof precedence[number], [boolean,Action,string]> = {
    restriction:[restricted,"DO_NOT_CONTACT","An explicit contact restriction applies. Suppress contact."],
    conflict:[conflict,"INVESTIGATE","Reconcile conflicting inputs before acting."],
    economics:[has("NEGATIVE_CONTRIBUTION"),"INVESTIGATE","Review the recorded cost drivers before expanding."],
    friction:[friction && !cancelled,has("HIGH_FAILURE_RATE") && (has("EXCESSIVE_RETRIES") || has("WORKFLOW_ABANDONMENT"))
      ? "OPTIMISE":"INVESTIGATE","Resolve technical friction before considering expansion."],
    cancellation:[cancelled,has("RECOVERY_OPPORTUNITY") && !friction ? "RECOVER":"INVESTIGATE",
      has("RECOVERY_OPPORTUNITY") && !friction ? "Cancellation is confirmed and the original blocker was verified resolved. Review eligibility." :
      "Verify the cancellation blocker and outstanding issues."],
    decline:[has("POTENTIAL_CHURN"),"RETAIN","Declining participation and supporting complaints warrant retention review."],
    insufficient:[has("INSUFFICIENT_DATA"),"INVESTIGATE","Gather missing usage or value evidence."],
    onboard:[has("ONBOARDING_FRICTION"),"ONBOARD","Review setup with the under-engaged team."],
    expand:[has("EXPANSION_OPPORTUNITY"),"EXPAND","Review capacity for additional users given high acceptance and consumption."],
    replicate:[has("SUCCESSFUL_AUTOMATION"),"REPLICATE","Document repeatable workflows with accepted outputs."],
    monitor:[true,"MONITOR","No material intervention is supported."],
  };
  const [,action,reasoning] = precedence.map(key=>rules[key]).find(([enabled])=>enabled)!;
  const approval_required = !["DO_NOT_CONTACT","MONITOR"].includes(action);
  const confidence = action==="INVESTIGATE" ? null : restricted || action==="RECOVER" ? 1 :
    signals.find(s=>s.confidence!==null)?.confidence ?? null;
  return RecommendationSchema.parse({
    recommendation_id:"rec_"+hash([p.customer.customer_id,asOf,action].join("|")),
    customer_id:p.customer.customer_id,prospect_id:null,assigned_employee_id:null,action,
    priority:restricted || friction || has("NEGATIVE_CONTRIBUTION") ? "high":"medium",reasoning,
    supporting_signal_ids:signals.map(s=>s.signal_id),evidence_ids,confidence,expected_outcome:null,
    limitations:analysis.limitations,approval_required,approval_status:approval_required?"pending":"not_required",
    created_at:asOf,data_origin:p.data_origin,supporting_metrics:analysis.metrics,
    missing_information:analysis.missing_information,measurement_ids,
  });
}
