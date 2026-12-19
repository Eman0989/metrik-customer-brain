import { thresholds } from "../../config/intelligence";
import { SignalSchema, type Signal, type SignalCategory } from "../../types";
import { AnalysisSchema } from "../../types/intelligence";
import { hash } from "../knowledge/filesystem";
import type { Profile } from "../memory/profile-builder";
import { contribution } from "../profitability/contribution";
import { creditEfficiency } from "./credit-efficiency";
import { intentReality, comparable, divide } from "./intent-reality";

export function detectSignals(p:Profile, t=thresholds) {
  const u = p.usage.at(-1), previous = p.usage.at(-2);
  const d = p.discovery.findLast(item=>comparable(item,u));
  const fin = p.profitability.at(-1);
  const economics = contribution(fin);
  const i = intentReality(d,u), c = creditEfficiency(u,d,t);
  const r = p.resolution, customer = p.customer;
  const restricted = p.do_not_contact===true || p.recommendations.some(item=>item.action==="DO_NOT_CONTACT");
  const cancelled = customer.customer_status === "cancelled";
  const recoveredBlocker = !!(cancelled && r && customer.cancellation_date &&
    r.blocker === customer.reported_cancellation_reason && r.remaining_blockers?.length === 0 &&
    Date.parse(r.released_at)>Date.parse(customer.cancellation_date) &&
    Date.parse(r.verified_at)>=Date.parse(r.released_at));
  const decline = previous && u && Date.parse(previous.period_end)===Date.parse(u.period_start) &&
    Date.parse(previous.period_end)-Date.parse(previous.period_start)===Date.parse(u.period_end)-Date.parse(u.period_start)
    && previous.active_users !== null && u.active_users !== null
    ? divide(previous.active_users-u.active_users,previous.active_users,100) : null;
  const measurement_ids = [...new Set([customer.customer_id,d?.discovery_id,u?.snapshot_id,previous?.snapshot_id,
    fin?.profitability_id,r?.resolution_id,...p.signals.map(s=>s.signal_id),
    ...p.recommendations.filter(r=>r.action==="DO_NOT_CONTACT").map(r=>r.recommendation_id)].filter((v):v is string=>!!v))];
  const evidence_ids = [...new Set([
    ...c.evidence_ids,...fin?.evidence_ids ?? [],...previous?.evidence_ids ?? [],
    ...p.signals.flatMap(s=>s.evidence_ids),...p.complaints.map(e=>e.evidence_id),
    ...p.evidence.filter(e=>e.contradicting_evidence_ids.length).map(e=>e.evidence_id),
  ])];
  const asOf = [customer.updated_at,u?.period_end,fin?.period_end,r?.verified_at,...p.signals.map(s=>s.detected_at)]
    .filter((v):v is string=>!!v).sort((a,b)=>Date.parse(a)-Date.parse(b)).at(-1)!;
  const current = p.signals.filter(s=>s.claim_status!=="hypothetical" && s.claim_status!=="unknown" &&
    (!s.expires_at || Date.parse(s.expires_at)>Date.parse(asOf)));
  const has = (type:string)=>current.some(s=>s.signal_type===type);
  const conflict = i.allowance_conflict || (!!u && p.discovery.some(item=>item.discovery_date &&
    Date.parse(item.discovery_date)>Date.parse(u.period_start) && Date.parse(item.discovery_date)<Date.parse(u.period_end))) || p.evidence.some(e=>e.contradicting_evidence_ids.length>0) ||
    (has("POTENTIAL_CHURN") && (has("EXPANSION_OPPORTUNITY") || (c.productive && c.high && c.low))) ||
    (has("HIGH_PRODUCTIVE_CONSUMPTION") && (has("HIGH_FAILURE_RATE") || c.highFailure)) ||
    (has("HIGH_FAILURE_RATE") && c.productive && c.high) ||
    (fin?.contribution_amount != null && economics.contribution !== null && fin.contribution_amount !== economics.contribution);
  const friction = c.highFailure || c.retry || c.abandonment ||
    current.some(s=>s.signal_category==="technical_friction" ||
      ["HIGH_FAILURE_RATE","EXCESSIVE_RETRIES","WORKFLOW_ABANDONMENT"].includes(s.signal_type));
  const missing_information = [...new Set([...c.missing_information,...i.reasons,...economics.missing_fields,
    ...(cancelled && !recoveredBlocker ? ["verified resolution of all blockers"] : [])])];
  const limitations = [...c.limitations,"Demonstration rules. Confidence measures input coverage, not likelihood.",
    ...(conflict ? ["Conflicting evidence requires review."] : [])];
  const metrics = {adoption_rate:i.adoption_rate,adoption_gap:i.adoption_gap,consumption_rate:i.consumption_rate,
    ...c.metrics,active_user_decline:decline, currency:economics.currency,total_revenue:economics.total_revenue,
    total_variable_cost:economics.total_variable_cost,contribution:economics.contribution,
    contribution_margin:economics.contribution_margin,financial_completeness:economics.data_completeness};
  const analysis = AnalysisSchema.parse({metrics,classification:c.classification,profitability:economics.classification,
    missing_information,limitations,explanations:[c.explanation,economics.explanation,...i.reasons],
    projection:{claim_status:i.projection_status,assumption:i.assumption,
      projected_capacity_percentage:i.projected_capacity_percentage,
      projected_full_adoption_consumption:i.projected_full_adoption_consumption}});
  const signals:Signal[] = [];
  function add(signal_type:string,signal_category:SignalCategory,description:string,severity:Signal["severity"]="medium",
    confidence:number|null=c.evidence_confidence) {
    signals.push(SignalSchema.parse({
      signal_id:"sig_"+hash([customer.customer_id,asOf,signal_type].join("|")),customer_id:customer.customer_id,
      prospect_id:null,signal_type,signal_category,description,severity,confidence,claim_status:"inferred",
      detected_at:asOf,expires_at:null,evidence_ids,measurement_ids,missing_information,limitations,data_origin:p.data_origin,
    }));
  }
  if (c.low) add("LOW_ADOPTION","adoption","Active users are below the adoption threshold.");
  if (c.highFailure) add("HIGH_FAILURE_RATE","technical_friction","Task failure rate reached the review threshold.","high");
  if (c.retry) add("EXCESSIVE_RETRIES","technical_friction","Repeated attempts exceed the retry threshold.");
  if (c.abandonment) add("WORKFLOW_ABANDONMENT","technical_friction","Abandoned tasks warrant workflow review.");
  if (c.under) add("ONBOARDING_FRICTION","adoption","Low participation coincides with low credit use.");
  if (c.productive && c.high) add("HIGH_PRODUCTIVE_CONSUMPTION","credit_efficiency","High consumption coincides with accepted outputs.");
  const needsCapacity = i.projected_capacity_percentage !== null && i.projected_capacity_percentage>100;
  const daysSinceSignup = customer.signup_date && u ? (Date.parse(u.period_end)-Date.parse(customer.signup_date))/86400000 : null;
  const onboarding = c.low && daysSinceSignup!==null && daysSinceSignup>=0 && daysSinceSignup<=t.initialRolloutDays;
  if(onboarding && !c.under && !friction && !cancelled && c.productive)
    add("ONBOARDING_FRICTION","adoption","Review rollout support during initial onboarding.");
  if (!onboarding && !restricted && c.productive && c.high && c.low && needsCapacity && !friction && !cancelled && !conflict &&
      economics.classification!=="NEGATIVE_CONTRIBUTION" && !has("POTENTIAL_CHURN"))
    add("EXPANSION_OPPORTUNITY","expansion","Accepted work and unused seats support a capacity review.");
  if (economics.classification==="NEGATIVE_CONTRIBUTION")
    add("NEGATIVE_CONTRIBUTION","profitability","Recorded variable costs exceed revenue.","high",economics.data_completeness);
  if (!restricted && !cancelled && !friction && c.productive && (c.metrics.recurring_automation_usage ?? 0)>=t.minRepeatableWorkflows) {
    add("SUCCESSFUL_AUTOMATION","customer_success","Recurring workflows coexist with high output acceptance.");
    add("CUSTOMER_CHAMPION_CANDIDATE","customer_success","Review repeatable workflows for a potential champion.","low");
  }
  if (!cancelled && decline !== null && decline>=t.decline &&
    (p.complaints.some(e=>e.evidence_quality==="high" || e.evidence_quality==="medium") || friction))
    add("POTENTIAL_CHURN","churn","Comparable active user counts declined alongside friction. Cancellation is unconfirmed.","high");
  if (!restricted && recoveredBlocker) add("RECOVERY_OPPORTUNITY","recovery","The original cancellation blocker was verified resolved after release.","medium",1);
  if (conflict || (cancelled ? !recoveredBlocker : c.classification==="INSUFFICIENT_EVIDENCE"))
    add("INSUFFICIENT_DATA","data_quality",conflict ? "Conflicting inputs require review." : "Missing support for a commercial action.","medium",null);
  return {signals,analysis,conflict,friction,restricted,cancelled,asOf,evidence_ids,measurement_ids};
}
