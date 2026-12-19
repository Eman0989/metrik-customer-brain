import { thresholds, valueRules } from "../../config/intelligence";
import { FactsSchema,ValueSchema,type Facts } from "../../types/value";

export function assessValue(input:Facts, rules=valueRules) {
  const f=FactsSchema.parse(input);
  const measured=[...f.verified_outcomes,...f.achieved];
  const positive=[...measured,...f.reports],negative=[...f.unmet,...f.complaints,...f.blockers];
  const enough=(f.attempts??0)>=thresholds.minAttempts;
  const accepted=(f.outputs??0)>=thresholds.minOutputs && (f.acceptance??-1)>=thresholds.acceptance;
  const repeat=(f.workflows?.length??0)>=rules.repeat;
  const reliable=enough && (f.task_success_rate??-1)>=thresholds.success;
  if (reliable) positive.push("Reliable task completion (technical only)");
  if (accepted) positive.push("High output acceptance");
  if (repeat) positive.push("Recurring automation");
  if (f.departments.length>1) positive.push("Multiple active departments");
  if (f.integrations?.length) positive.push("Connected tools (availability only)");
  if (f.persistent_failures || (enough && (f.failure_rate??0)>=thresholds.failure)) negative.push("Frequent failures");
  if (enough && (f.retry_rate??0)>=thresholds.retry) negative.push("Repeated retries");
  if (enough && (f.abandonment_rate??0)>=thresholds.abandonment) negative.push("Abandoned work");
  if ((f.outputs??0)>=thresholds.minOutputs && f.acceptance!==null && f.acceptance<rules.lowAcceptance)
    negative.push("Low output acceptance");
  const strong=measured.length>0 || (accepted && reliable && repeat);
  const benefit=strong || f.reports.length>0 || accepted;
  const classification=negative.length ? benefit?"MIXED_VALUE":"LOW_VALUE" :
    strong?"HIGH_VALUE":benefit?"MODERATE_VALUE":"INSUFFICIENT_EVIDENCE";
  const evidence=measured.length ? "MEASURED_VALUE" : f.reports.length || f.complaints.length ? "REPORTED_VALUE" :
    benefit || negative.length ? "INFERRED_VALUE":"UNKNOWN_VALUE";
  const reasons={
    HIGH_VALUE:measured.length?"A verified outcome or objective is recorded.":"Accepted outputs coincide with reliable recurring work.",
    MODERATE_VALUE:"A benefit is reported or outputs were accepted. Validate its business impact.",
    LOW_VALUE:"Friction or unmet needs are present without a demonstrated benefit.",
    MIXED_VALUE:"Benefits and friction coexist. Check both with the customer.",
    INSUFFICIENT_EVIDENCE:"Activity and technical completion alone cannot establish business value.",
  };
  return ValueSchema.parse({customer_id:f.customer_id,dataset_scope:f.dataset_scope,
    value_classification:classification,value_evidence_type:evidence,positive_indicators:positive,negative_indicators:negative,
    achieved_objectives:f.achieved,unmet_objectives:f.unmet,supporting_evidence_ids:f.evidence_ids,
    measurement_ids:f.measurement_ids,supporting_measurements:{task_success_rate:f.task_success_rate,
      failure_rate:f.failure_rate,acceptance:f.acceptance,recurring_workflows:f.workflows?.length??null,
      retry_rate:f.retry_rate,abandonment_rate:f.abandonment_rate},
    missing_information:[...(!measured.length?["verified business outcome"]:[]),
      ...(f.acceptance===null?["output acceptance"]:[]),...(!f.objectives.length?["original objectives"]:[])],
    confidence:measured.length && !negative.length?"direct":evidence==="UNKNOWN_VALUE"?"unknown":"limited",
    explanation:reasons[classification],limitations:["No financial ROI or renewal is established.",
      "Usage volume and vendor margin are independent of this assessment."]});
}
