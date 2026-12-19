import {thresholds} from "../../config/intelligence";
import {metrikDemoV2 as preview,previewAccounts} from "../../mocks/preview-v2";
import {FactsSchema,ScopeSchema,type Scope} from "../../types/value";
import {EntityIdSchema} from "../../types/common";
import {customerIds,getCustomerProfile} from "../memory/customer-memory";
import {MissingRecord} from "../knowledge/retrieval";
import {detectSignals} from "./signal-engine";
import {contribution} from "../profitability/contribution";

export function accountIds(scope:Scope) {
  ScopeSchema.parse(scope);
  if(scope==="preview_v2") return previewAccounts.map(c=>c.customer_id);
  return scope==="synthetic"?customerIds(scope):[];
}
export function factsFor(id:string,scope:Scope) {
  EntityIdSchema.parse(id);
  if(!accountIds(scope).includes(id)) throw new MissingRecord("Account outside dataset");
  if(scope==="preview_v2") {
    const same=(r:{customer_id:string})=>r.customer_id===id;
    const c=previewAccounts.find(same)!,f=preview.data.profitability.find(same)!,u=preview.data.usage.find(same)!;
    const evidence=preview.data.evidence.filter(same);
    return FactsSchema.parse({...c,dataset_scope:scope,period:preview.meta.period,usage_period:preview.meta.period,
      revenue:f.subscription_revenue,contribution:c.preview_contribution.contribution,
      infrastructure:f.infrastructure_cost,support:f.support_cost,attempts:u.tasks_attempted,
      evidence_ids:evidence.map(e=>e.evidence_id),measurement_ids:[id],
      complaints:evidence.filter(e=>/cancelled over missing integration/i.test(e.claim)).map(e=>e.claim)});
  }
  const p=getCustomerProfile(id,"synthetic"),u=p.usage.at(-1),d=p.discovery.at(-1),f=p.profitability.at(-1);
  const {analysis,measurement_ids}=detectSignals(p);
  const period=(v?:{period_start:string;period_end:string})=>v?v.period_start+"/"+v.period_end:null;
  return FactsSchema.parse({...p.customer,...analysis.metrics,dataset_scope:scope,plan:p.customer.subscription_plan,
    channel:p.customer.acquisition_channel,use_cases:p.customer.primary_use_cases??[],objectives:d?.expected_business_outcomes??[],
    workflows:u?.recurring_workflows,integrations:u?.connected_integrations,departments:u?.active_departments??[],
    acceptance:analysis.metrics.output_acceptance_rate,attempts:u?.tasks_attempted,outputs:u?.outputs_generated,
    period:period(f),usage_period:period(u),revenue:contribution(f).total_revenue,
    subscription_revenue:f?.subscription_revenue,support:f?.support_cost,infrastructure:f?.infrastructure_cost,measurement_ids,
    evidence_ids:p.evidence.map(e=>e.evidence_id),complaints:p.complaints.map(e=>e.claim),
    reports:p.reported_successes.map(e=>e.claim),events:p.memory,
    completed:p.memory.filter(m=>m.claim_status==="observed"&&m.event_type==="successful_workflow").map(m=>m.summary),
    persistent_failures:p.usage.length>1 && p.usage.slice(-2).every(v=>v.tasks_attempted!==null&&
      v.tasks_attempted>=thresholds.minAttempts && v.tasks_failed!==null && v.tasks_failed/v.tasks_attempted*100>=thresholds.failure),
    verified_outcomes:p.memory.filter(m=>m.claim_status==="observed"&&m.event_type==="verified_business_outcome").map(m=>m.summary),
    signup:p.customer.signup_date?.includes("T")?p.customer.signup_date:null,
  });
}
export function cohort(scope:Scope) {return accountIds(scope).map(id=>factsFor(id,scope));}
