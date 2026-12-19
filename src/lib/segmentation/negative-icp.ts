import {thresholds,valueRules} from "../../config/intelligence";
import {NegativeSchema,type Facts} from "../../types/value";
import {assessValue} from "../intelligence/value-realisation";

export function negativeICP(f:Facts) {
  const findings:string[]=[];
  if((f.contribution??0)<0) findings.push("Negative statement contribution");
  if(f.revenue!==null && f.infrastructure!==null && f.infrastructure>f.revenue) findings.push("Infrastructure exceeds revenue");
  if(f.revenue!==null && f.revenue>0 && f.support!==null && f.support/f.revenue>=valueRules.supportShare)
    findings.push("Review support burden");
  const costs=!!findings.length;
  const friction=f.persistent_failures || f.blockers.length>0 ||
    ((f.attempts??0)>=thresholds.minAttempts && (f.failure_rate??0)>=thresholds.failure);
  if(friction) findings.push("Technical friction requires investigation");
  if(assessValue(f).value_classification==="LOW_VALUE") findings.push("Limited benefit with adverse signals");
  const classification=f.fit_confirmed?"CUSTOMER_FIT_PROBLEM":f.pricing_mismatch?"PRICING_MISMATCH":
    friction?"PRODUCT_FRICTION":f.incomplete_onboarding?"ONBOARDING_PROBLEM":
    costs?"COST_STRUCTURE_PROBLEM":"INSUFFICIENT_EVIDENCE";
  const actions={
    CUSTOMER_FIT_PROBLEM:["Verify an explicitly documented requirement mismatch","Revisit scope with the customer"],
    PRICING_MISMATCH:["Compare contracted terms and delivered value","Review plan alternatives with consent"],
    PRODUCT_FRICTION:["Trace failed tasks and integration errors","Repair and retest a representative workflow"],
    ONBOARDING_PROBLEM:["Check incomplete setup milestones","Guide the first useful workflow"],
    COST_STRUCTURE_PROBLEM:["Separate infrastructure and support drivers","Review delivery costs and pricing while preserving customer benefit"],
    INSUFFICIENT_EVIDENCE:["Collect outcome and cost evidence","Avoid a fit judgement"],
  };
  return NegativeSchema.parse({customer_id:f.customer_id,dataset_scope:f.dataset_scope,classification,findings,
    investigation:actions[classification][0],corrective_actions:actions[classification].slice(1),evidence_ids:f.evidence_ids,
    limitations:["Diagnostic only. Neither industry nor negative contribution warrants exclusion.",
      f.dataset_scope==="preview_v2"?"Two-cost preview basis.":"Full statement basis where available."]});
}
