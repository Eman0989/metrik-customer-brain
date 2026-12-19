import { expect,test } from "vitest";
import raw from "@/mocks/metrik-demo-v2.json";
import { metrikDemoV2,previewAccounts,previewRevenue } from "@/mocks/preview-v2";
import { adaptPreviewV2,pillars } from "@/lib/data/adapters/preview-v2";
import { previewCapacity } from "@/lib/simulation/capacity";

const account=(id:string)=>previewAccounts.find(a=>a.customer_id===id)!;

test("lossless Maciej preview contract and stable customer joins",()=>{
  expect(metrikDemoV2).toEqual(raw);
  expect(previewAccounts).toHaveLength(24);
  expect(metrikDemoV2.data.segments).toHaveLength(4);
  expect(previewAccounts.flatMap(a=>a.timeline)).toHaveLength(96);
  for (const a of previewAccounts) {
    expect(a.timeline.map(e=>e.type)).toEqual(["discovery","usage","evidence","recommendation"]);
    const r=a.recommendations[0];
    expect(r.pillar).toBe(pillars[r.action]);
    expect(r).toEqual(raw.data.recommendations.find(x=>x.customer_id===a.customer_id));
  }
  const input=structuredClone(raw);
  input.data.usage.reverse();
  input.data.profitability.reverse();
  expect(adaptPreviewV2(input).accounts).toEqual(previewAccounts);
});

test.each([["C1",96,4,21000,70,291.6666666667],["C2",32,68,-3000,-10,875]] as const)(
  "exact %s benchmarks",(id,success,failure,amount,margin,cost)=>{
    const a=account(id);
    expect(a).toMatchObject({consumption_rate:70,adoption_rate:25,adoption_gap:15,
      credits_per_active_user:5600,task_success_rate:success,failure_rate:failure,
      preview_contribution:{contribution:amount,contribution_margin:margin},amount_matches_preview:true});
    expect(a.credits_per_successful_task).toBeCloseTo(cost,2);
  });

test("C3 missing inputs are not treated as zeros",()=>{
  expect(account("C3")).toMatchObject({adoption_rate:null,adoption_gap:null,task_success_rate:null,
    failure_rate:null,credits_per_successful_task:null,preview_contribution:{contribution:null,contribution_margin:null},
    projection:{projected_credits:null,capacity_shortfall:null}});
});

test("C4 last paid month is preserved outside active MRR",()=>{
  expect(account("C4")).toMatchObject({subscription_revenue:30000,revenue_basis:"last_paid_month",
    preview_contribution:{contribution:19000}});
  expect(previewRevenue).toMatchObject({active_mrr:622000,cancelled_last_paid_revenue:168000,
    active_count:19,cancelled_count:5});
  const changed=structuredClone(raw);
  changed.data.profitability.find(f=>f.customer_id==="C4")!.subscription_revenue+=500;
  expect(adaptPreviewV2(changed).summary.active_mrr).toBe(622000);
});

test("all supplied contributions reconcile on the two-cost basis only",()=>{
  expect(previewAccounts.filter(a=>a.amount_matches_preview===true)).toHaveLength(19);
  expect(previewAccounts.filter(a=>a.preview_contribution.contribution===null)).toHaveLength(5);
  for (const a of previewAccounts) {
    expect(a.full_contribution.contribution).toBeNull();
    expect(a.missing_financial_fields).toEqual(expect.arrayContaining(["additional_revenue","other_variable_cost"]));
  }
  const changed=structuredClone(raw);
  Object.assign(changed.data.profitability[0],{additional_revenue:100,other_variable_cost:500});
  expect(adaptPreviewV2(changed).accounts[0].full_contribution.contribution).toBe(20600);
  Object.assign(changed.data.profitability[0],{support_cost:null});
  expect(adaptPreviewV2(changed).accounts[0].preview_contribution.contribution).toBeNull();
});

test("C1 preview percentages, capacity multiplier and assumption text",()=>{
  const {usage,assumptions,discovery}=metrikDemoV2.data;
  const simulate=(changes:Partial<typeof assumptions>)=>previewCapacity(usage[0],discovery[0].expected_users,{...assumptions,...changes});
  expect(simulate({})).toEqual({claim_status:"hypothetical",projected_credits:112000,capacity_shortfall:72000});
  expect(simulate({credit_reduction_pct:20})).toMatchObject({projected_credits:89600,capacity_shortfall:49600});
  expect(simulate({target_adoption_pct:50,plan_capacity_multiplier:2,formula:"ignored"}))
    .toMatchObject({projected_credits:56000,capacity_shortfall:0});
});

test("rejects fractional cents, unrelated references and origin mismatch",()=>{
  const input=structuredClone(raw);
  input.data.profitability[0].subscription_revenue=0.25;
  expect(()=>adaptPreviewV2(input)).toThrow();
  const other=structuredClone(raw);
  other.data.recommendations[0].evidence_ids=["V1"];
  expect(()=>adaptPreviewV2(other)).toThrow();
  expect(()=>adaptPreviewV2({...raw,meta:{...raw.meta,data_origin:"public_research"}})).toThrow();
});
