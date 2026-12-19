import {thresholds} from "../../config/intelligence";
import {SuccessSchema,type Facts} from "../../types/value";
import {active} from "./reverse-icp";
import {divide} from "../intelligence/ratios";

export function successPatterns(rows:Facts[]) {
  if(!rows.length) return [];
  const scope=rows[0].dataset_scope;
  if(rows.some(r=>r.dataset_scope!==scope)) throw Error("Mixed scopes");
  // Outcome definition never includes the behaviour under comparison.
  const paid=rows.filter(r=>active(r)&&r.contribution!==null&&r.period&&r.currency&&r.period===r.usage_period);
  const compatible=new Set(paid.map(r=>r.period+"/"+r.currency)).size===1?paid:[];
  const dimensions: [string,string,(r:Facts)=>boolean|null][]=[
    ["reliable","Task success at or above "+thresholds.success+"%",r=>r.task_success_rate===null?null:r.task_success_rate>=thresholds.success],
    ["recurring","Recurring workflows",r=>r.workflows===null?null:r.workflows.length>0],
    ["integrated","Connected tools",r=>r.integrations===null?null:r.integrations.length>0],
    ["accepted","Output acceptance at or above "+thresholds.acceptance+"%",r=>r.acceptance===null?null:r.acceptance>=thresholds.acceptance],
    ["departments","Multiple active departments",r=>r.departments.length?r.departments.length>1:null],
  ];
  return dimensions.map(([key,name,measure])=>{
    const eligible=compatible.filter(r=>measure(r)!==null);
    const positive=eligible.filter(r=>r.contribution!>0),other=eligible.filter(r=>r.contribution!<=0);
    const support=positive.filter(measure),valid=positive.length>=2 && other.length>=2;
    const a=valid?divide(support.length,positive.length,100):null;
    const b=valid?divide(other.filter(measure).length,other.length,100):null;
    return SuccessSchema.parse({dataset_scope:scope,pattern_id:"success_"+key,pattern_name:name,behaviour:name,
      eligible_sample_size:eligible.length,successful_group_size:positive.length,comparison_group_size:other.length,
      supporting_customer_count:support.length,observed_frequency:a,comparison_frequency:b,
      percentage_point_difference:a!==null && b!==null?a-b:null,
      supporting_evidence_ids:[...new Set(support.flatMap(r=>r.evidence_ids))],example_customer_ids:support.slice(0,3).map(r=>r.customer_id),
      applicability:valid?"EXPLORATORY":"INSUFFICIENT_EVIDENCE",
      limitations:["Synthetic active accounts. Positive versus nonpositive contribution, not customer value or retention.",
        "At least two accounts per group required. Unadjusted industry mix. No causal inference.",
        ...(valid && !positive.some(r=>other.some(o=>o.industry===r.industry))?
          ["No industry overlaps the two groups. Industry and commercial group cannot be separated."]:[]),
        scope==="preview_v2"?"Two-cost preview contribution.":"Full contribution only."]});
  });
}
