import {test,expect} from "vitest";
import {FactsSchema} from "@/types/value";
import {evaluate} from "../part5/evaluate";
import {assessValue} from "@/lib/intelligence/value-realisation";
import {valueMatrix} from "@/lib/intelligence/value-matrix";
import {timeToValue} from "@/lib/intelligence/time-to-value";
import {factsFor,cohort} from "@/lib/intelligence/datasets";
import {recommendWorkflows} from "@/lib/intelligence/workflow-recommender";
import {negativeICP} from "@/lib/segmentation/negative-icp";
import {reverseICP} from "@/lib/segmentation/reverse-icp";
import {successPatterns} from "@/lib/segmentation/success-patterns";
import * as tools from "@/lib/knowledge/part5/tools";

for(const row of evaluate()) test("scenario "+row.case,()=>expect(row.actual).toBe(row.expected));

const demo=FactsSchema.parse({customer_id:"account",dataset_scope:"synthetic",consumption_rate:10});
test("value requires independent benefit evidence",()=>{
  const technical={...demo,task_success_rate:100,attempts:20};
  expect(assessValue(technical).value_classification).toBe("INSUFFICIENT_EVIDENCE");
  expect(assessValue({...technical,reports:["Time saved"]}).value_evidence_type).toBe("REPORTED_VALUE");
  const measured={...technical,verified_outcomes:["Reconciled invoices"],contribution:-100};
  expect(assessValue(measured).value_evidence_type).toBe("MEASURED_VALUE");
  expect(valueMatrix(measured).classification).toBe("LOW_USAGE_HIGH_VALUE");
  expect(negativeICP(measured).classification).toBe("COST_STRUCTURE_PROBLEM");
  expect(valueMatrix({...demo,complaints:["Not useful"]}).classification).toBe("LOW_USAGE_LOW_VALUE");
  expect(assessValue({...demo,reports:["Useful"],complaints:["Slow"]}).value_classification).toBe("MIXED_VALUE");
});

test("time to value uses only observed timestamped milestones after signup",()=>{
  const event=(day:number,claim_status="observed",event_type="successful_task")=>({
    timestamp:"2026-01-0"+day+"T00:00:00Z",claim_status,event_type});
  const f={...demo,signup:"2026-01-02T00:00:00Z",events:[event(5),event(1),event(3,"reported"),event(4),
    event(6,"observed","accepted_output"),event(7,"observed","recurring_workflow"),event(9,"observed","verified_business_outcome")]};
  expect(timeToValue(f)).toMatchObject({first_successful_task_days:2,first_accepted_output_days:4,
    first_recurring_workflow_days:5,first_verified_outcome_days:7});
  expect(timeToValue({...f,signup:null}).first_successful_task_days).toBeNull();
  expect(tools.getTimeToValue("C1","preview_v2").first_verified_outcome_days).toBeNull();
});

test("reverse ICP uses matched active rows and preserves missing cost coverage",()=>{
  const groups=tools.getReverseICP({scope:"preview_v2"});
  expect(groups.map(g=>g.segment_name)).toEqual(["Agency","Consulting","Retail","Software"]);
  const [a,,r,s]=groups;
  expect(a).toMatchObject({rank:1,active_customer_count:5,cancelled_customer_count:1,
    active_mrr:160000,total_contribution:115000,contribution_margin:71.875,exploratory:true});
  expect(r).toMatchObject({active_mrr:0,average_revenue:null,retention_rate:null,rank:null});
  expect(s).toMatchObject({financial_sample_size:5,active_customer_count:10,rank:null,total_contribution:-11000});
  expect(s.contribution_margin).toBeCloseTo(-6.7073);
  expect(groups.reduce((sum,g)=>sum+g.active_mrr!,0)).toBe(622000);
  expect(tools.getSegmentById(s.segment_id,"preview_v2")).toEqual(s);
  expect(tools.getReverseICP({scope:"synthetic"})[0].rank).toBeNull();
  expect(tools.getReverseICP({scope:"public_research"})).toEqual([]);
});

test("incompatible statements and mixed datasets cannot be combined",()=>{
  const a=factsFor("C1","preview_v2"),b=factsFor("C6","preview_v2");
  expect(reverseICP([a,{...b,currency:"EUR"}])[0].total_contribution).toBeNull();
  expect(reverseICP([a,{...b,period:"2025-11"}])[0].contribution_margin).toBeNull();
  expect(()=>reverseICP([demo,b])).toThrow();
  expect(()=>reverseICP([a,a])).toThrow();
});

test("a behaviour never defines membership in its own comparison",()=>{
  const rows=cohort("preview_v2");
  const [first,recurring]=successPatterns(rows);
  expect(first).toMatchObject({eligible_sample_size:14,successful_group_size:9,comparison_group_size:5,
    observed_frequency:100,comparison_frequency:0,percentage_point_difference:100});
  expect(recurring.observed_frequency).toBeNull();
  const changed=successPatterns(rows.map(r=>({...r,task_success_rate:0})))[0];
  expect(changed.successful_group_size).toBe(9);
  expect(changed.observed_frequency).toBe(0);
  expect(successPatterns([rows[0]])[0].comparison_frequency).toBeNull();
});

test("public patterns preserve both sides, source traceability and anonymity",()=>{
  const leave=tools.getReasonsToLeave(),stay=tools.getReasonsToStay();
  for(const rows of [leave,stay]) {
    expect(rows.some(p=>p.supporting_evidence_ids.includes("VKT-E042"))).toBe(true);
    for(const p of rows) {
      const evidence=tools.getSupportingEvidence(p.supporting_evidence_ids,"public_research");
      expect(new Set(evidence.map(e=>e.source_id)).size).toBe(p.unique_source_count);
      expect(p.evidence_count).toBe(evidence.length);
    }
  }
  expect(tools.getCandidateCompanies()).toHaveLength(7);
  expect(()=>tools.getCustomerValue("VKT-E045","public_research")).toThrow();
  expect(tools.getReasonsToStay({scope:"preview_v2"})).toHaveLength(0);
});

test("workflow recommendations use citations, exclude implemented workflows and tolerate sparse data",()=>{
  const list=tools.getRecommendedWorkflows("C1","preview_v2");
  expect(list.map(w=>w.use_case_id)).toEqual(["meeting","reporting","competitor"]);
  for(const w of list) {
    const [e]=tools.getSupportingEvidence(w.supporting_evidence_ids,"public_research");
    expect(w.source_urls).toContain(e.url);
    expect(w.claim_status).toBe("hypothetical");
  }
  const cases=tools.getUseCases();
  expect(recommendWorkflows({...demo,industry:"Agency",completed:["meeting"]},cases)).toHaveLength(2);
  expect(recommendWorkflows(demo,cases)).toEqual([]);
  expect(tools.getUseCases({id:"meeting"})).toHaveLength(1);
});

test("tools enforce scope boundaries and limits",()=>{
  expect(tools.compareCustomerValue(["C1","C2"],"preview_v2")).toHaveLength(2);
  expect(()=>tools.compareCustomerValue(Array.from({length:21},(_,i)=>"C"+(i+1)),"preview_v2")).toThrow();
  expect(()=>tools.getCustomerValue("C1","synthetic")).toThrow();
  expect(()=>tools.getCustomerValue("../C1","preview_v2")).toThrow();
  expect(()=>tools.getSupportingEvidence(["V0"],"public_research")).toThrow();
  expect(tools.getSupportingEvidence(["V0"],"preview_v2")[0].url).toBeNull();
  expect(()=>tools.getUseCases({limit:101})).toThrow();
  expect(tools.getNegativeICP({scope:"internal_telemetry"})).toEqual([]);
});
