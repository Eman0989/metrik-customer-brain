import {z} from "zod";
import {SegmentSchema} from "../../types/segment";
import {ScopeSchema,type Facts} from "../../types/value";
import {valueRules} from "../../config/intelligence";
import {sumMinorUnits} from "../profitability/contribution";
import {divide} from "../intelligence/ratios";
import {hash} from "../knowledge/filesystem";

export const CohortSchema=SegmentSchema.extend({
  dataset_scope:ScopeSchema,customer_count:z.int(),active_customer_count:z.int(),cancelled_customer_count:z.int(),
  financial_sample_size:z.int(),total_contribution:z.int().nullable(),contribution_basis:z.string(),
  contribution_margin:z.number().nullable(),average_adoption:z.number().nullable(),average_task_success:z.number().nullable(),
  active_mrr:z.int().nullable(),currency:z.string().nullable(),period:z.string().nullable(),common_use_cases:z.array(z.string()),
  observed_characteristics:z.array(z.string()),distinguishing_characteristics:z.array(z.string()),
  data_coverage:z.record(z.string(),z.int()),rank:z.int().nullable(),exploratory:z.boolean(),
});
export type Cohort=z.infer<typeof CohortSchema>;
export const active=(f:Facts)=>["active","reactivated"].includes(f.customer_status);
const known=(xs:(number|null)[])=>xs.filter(x=>x!==null);
const average=(xs:number[])=>xs.length?xs.reduce((a,b)=>a+b,0)/xs.length:null;
function common(rows:string[][]) {
  const counts=new Map<string,number>();
  for(const row of rows) for(const key of new Set(row)) counts.set(key,(counts.get(key)??0)+1);
  return [...counts].filter(([,n])=>n>=2).map(([k])=>k).sort();
}
export function reverseICP(all:Facts[]) {
  if(!all.length) return [];
  const scope=all[0].dataset_scope;
  if(all.some(f=>f.dataset_scope!==scope) || new Set(all.map(f=>f.customer_id)).size!==all.length)
    throw Error("Expected one dataset and unique customer IDs");
  const groups=new Map<string,Facts[]>();
  for(const row of all) {
    const key=row.industry??"Unclassified";
    groups.set(key,[...groups.get(key)??[],row]);
  }
  const summaries=[...groups].map(([name,rows])=>{
    const current=rows.filter(active);
    const periods=new Set(current.flatMap(r=>r.period?[r.period]:[]));
    const currencies=new Set(current.flatMap(r=>r.currency?[r.currency]:[]));
    const period=periods.size===1?[...periods][0]:null,currency=currencies.size===1?[...currencies][0]:null;
    const valid=current.filter(r=>period && currency && r.period===period && r.currency===currency);
    const paid=valid.filter(r=>r.revenue!==null);
    const complete=paid.filter(r=>r.contribution!==null);
    const contributions=complete.length?sumMinorUnits(...complete.map(r=>r.contribution)):null;
    const margin=divide(contributions,sumMinorUnits(...complete.map(r=>r.revenue)),100);
    const usagePeriods=new Set(current.flatMap(r=>r.usage_period?[r.usage_period]:[]));
    const usage=current.filter(r=>usagePeriods.size===1 && r.usage_period);
    const adoption=known(usage.map(r=>r.adoption_rate)),success=known(usage.map(r=>r.task_success_rate));
    const revenue=average(known(paid.map(r=>r.revenue)));
    const evidence_ids=[...new Set(rows.flatMap(r=>r.evidence_ids))];
    const attributes=common(current.map(r=>[r.company_size,r.plan,r.channel].filter((x):x is string=>!!x)));
    return CohortSchema.parse({
      dataset_scope:scope,segment_id:"cohort_"+hash(scope+":"+name).slice(0,16),segment_name:name,segment_type:"reverse_icp",
      description:"Industry snapshot. Active accounts only for behavioural and financial measures.",
      customer_count:rows.length,sample_size:rows.length,customer_ids:rows.map(r=>r.customer_id),
      active_customer_count:current.length,cancelled_customer_count:rows.filter(r=>r.customer_status==="cancelled").length,
      financial_sample_size:complete.length,average_revenue:currency && revenue!==null?{amount_minor:Math.round(revenue),currency}:null,
      active_mrr:current.length===0?0:paid.length===current.length ? sumMinorUnits(...paid.map(r=>r.subscription_revenue)):null,
      period,currency,total_contribution:contributions,contribution_basis:scope==="preview_v2"?"preview_two_cost":"full_statement",
      contribution_margin:margin,average_contribution_margin:margin,average_adoption:average(adoption),average_task_success:average(success),
      retention_rate:null,common_use_cases:common(current.map(r=>r.use_cases)),
      common_integrations:common(current.map(r=>r.integrations??[])),common_workflows:common(current.map(r=>r.workflows??[])),
      common_pain_points:null,characteristics:attributes,observed_characteristics:[name,...attributes],
      distinguishing_characteristics:[],evidence_ids,
      data_coverage:{revenue:paid.length,contribution:complete.length,adoption:adoption.length,task_success:success.length},
      rank:null,confidence:null,exploratory:complete.length<valueRules.smallSample,
      limitations:["Exploratory synthetic snapshot. Cancellation counts are statuses, not churn rates.",
        "No retention window or expansion history. Missing financial inputs excluded from matched margin.",
        ...(scope==="preview_v2"?["Only infrastructure and support costs included."]:[]),
        ...(!current.length?["No active accounts."]:[]),
        ...(periods.size>1 || currencies.size>1?["Incompatible statements suppressed."]:[])],
    });
  });
  const eligible=summaries.filter(s=>s.segment_name!=="Unclassified" && s.contribution_margin!==null &&
    s.financial_sample_size>=valueRules.minFinancialSample &&
    s.financial_sample_size/s.active_customer_count>=valueRules.minFinancialCoverage);
  if(eligible.length>=2 && new Set(eligible.map(s=>s.currency+"/"+s.period)).size===1) {
    eligible.sort((a,b)=>b.contribution_margin!-a.contribution_margin! || a.segment_name.localeCompare(b.segment_name));
    eligible.forEach((s,i)=>{
      s.rank=i+1;
      const peers=eligible.filter(x=>x!==s);
      s.distinguishing_characteristics.push("Active margin difference versus other eligible industry mean (percentage points): "+
        (s.contribution_margin!-average(peers.map(x=>x.contribution_margin!))!).toFixed(2));
    });
  }
  return summaries.sort((a,b)=>(a.rank??Infinity)-(b.rank??Infinity)||a.segment_name.localeCompare(b.segment_name));
}
