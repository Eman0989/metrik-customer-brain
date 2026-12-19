import { expect,test } from "vitest";
import { getCustomerHistory, getCustomerProfile } from "@/lib/memory/customer-memory";
import { buildCustomerProfile } from "@/lib/memory/profile-builder";
import { decide } from "@/lib/intelligence/decision-engine";
import { detectSignals } from "@/lib/intelligence/signal-engine";
import { creditEfficiency } from "@/lib/intelligence/credit-efficiency";
import { intentReality } from "@/lib/intelligence/intent-reality";
import { contribution } from "@/lib/profitability/contribution";
import { researchIntelligence,reportedCompanies } from "@/lib/intelligence/research-intelligence";
import { getEvidenceById,getSourceById } from "@/lib/knowledge/retrieval";

const demo = (letter:string)=>getCustomerProfile("demo_"+letter,"synthetic");
test.each(["EXPAND","OPTIMISE","ONBOARD","RECOVER","INVESTIGATE","INVESTIGATE","REPLICATE","DO_NOT_CONTACT"]
  .map((action,i)=>["ABCDEFGH"[i],action]))("scenario %s yields %s",(letter,action)=>{
  const profile=demo(letter);
  expect(decide(profile).action).toBe(action);
  expect(decide(profile)).toEqual(decide(demo(letter)));
});

test("20 users and 40,000 credits produce a hypothetical linear projection",()=>{
  const p=demo("A");
  expect(intentReality(p.discovery[0],p.usage[0])).toMatchObject({
    adoption_rate:25,adoption_gap:15,consumption_rate:70,credits_per_active_user:5600,
    projected_full_adoption_consumption:112000,projected_capacity_percentage:280,projection_status:"hypothetical",
  });
});

test("same identity and spend can produce different actions from different outcomes",()=>{
  const a=demo("A"), b=demo("B");
  expect(a.usage[0].credits_consumed).toBe(b.usage[0].credits_consumed);
  a.usage[0]={...b.usage[0],customer_id:a.customer.customer_id};
  expect(decide(a).action).toBe("OPTIMISE");
  expect(detectSignals(a).analysis.metrics.task_success_rate).toBe(32);
});

test("invalid dates, zero users and conflicting allowances do not generate forecasts",()=>{
  const {usage:[u],discovery:[d]}=demo("A");
  expect(intentReality({...d,discovery_date:u.period_end},u).adoption_rate).toBeNull();
  expect(intentReality(d,{...u,period_end:u.period_start}).consumption_rate).toBeNull();
  expect(intentReality(d,{...u,active_users:0}).projected_capacity_percentage).toBeNull();
  expect(intentReality({...d,expected_users:0},u).adoption_rate).toBeNull();
  expect(intentReality({...d,contracted_credit_allowance:0},{...u,total_credits:0}).consumption_rate).toBeNull();
  expect(intentReality(d,{...u,total_credits:1}).allowance_conflict).toBe(true);
  expect(intentReality().reasons).toHaveLength(6);
});

test("credit-to-value uses direct task, workflow and output measures",()=>{
  const p=demo("G");
  const m=creditEfficiency(p.usage[0],p.discovery[0]).metrics;
  expect(m).toMatchObject({task_success_rate:96,failure_rate:4,retry_rate:2,abandonment_rate:0,
    credits_per_successful_task:28000/96,credits_per_active_user:28000/19,workflow_adoption:100,recurring_automation_usage:2});
  expect(m.output_acceptance_rate).toBeCloseTo(95.8333);
  const sparse=creditEfficiency({...p.usage[0],outputs_accepted:null});
  expect(sparse.classification).toBe("INSUFFICIENT_EVIDENCE");
  expect(sparse.evidence_confidence).toBeNull();
  expect(creditEfficiency({...p.usage[0],tasks_attempted:0}).metrics.failure_rate).toBeNull();
});

test("signed minor units, zero revenue, missing costs and currency validation",()=>{
  const f=demo("E").profitability[0];
  expect(contribution(f)).toMatchObject({total_revenue:1000000,total_variable_cost:1103000,
    contribution:-103000,contribution_margin:expect.closeTo(-10.3),classification:"NEGATIVE_CONTRIBUTION"});
  expect(contribution({...f,infrastructure_cost:null})).toMatchObject({classification:"UNKNOWN",contribution:null});
  expect(contribution({...f,subscription_revenue:0}).contribution_margin).toBeNull();
  expect(contribution({...f,subscription_revenue:1103000}).classification).toBe("BREAK_EVEN");
  expect(contribution({...f,subscription_revenue:2000000}).classification).toBe("POSITIVE_CONTRIBUTION");
  expect(()=>contribution({...f,currency:null})).toThrow();
  expect(()=>contribution({...f,additional_revenue:1.2})).toThrow();
});

test("contact restriction dominates conflicting signals and technical friction",()=>{
  const p=demo("A");
  const signals=detectSignals(p).signals;
  const expansion=signals.find(s=>s.signal_type==="EXPANSION_OPPORTUNITY")!;
  p.signals=[expansion,{...expansion,signal_type:"POTENTIAL_CHURN",signal_category:"churn"}];
  expect(decide(p).action).toBe("INVESTIGATE");
  p.signals=[{...expansion,signal_category:"technical_friction"}];
  expect(decide(p).action).toBe("INVESTIGATE");
  p.do_not_contact=true;
  expect(decide(p).action).toBe("DO_NOT_CONTACT");
  expect(decide(p).approval_required).toBe(false);
});

test("abandonment and high retries take precedence over high consumption",()=>{
  const p=demo("B");
  Object.assign(p.usage[0],{tasks_abandoned:18,tasks_failed:50});
  expect(detectSignals(p).signals.map(s=>s.signal_type)).toContain("WORKFLOW_ABANDONMENT");
  expect(decide(p).action).toBe("OPTIMISE");
});

test("recovery requires the same blocker and explicit clearance",()=>{
  const p=demo("D");
  p.resolution!.remaining_blockers=null;
  expect(decide(p).action).toBe("INVESTIGATE");
  p.resolution!.remaining_blockers=[];
  p.resolution!.blocker="Unrelated release";
  expect(decide(p).action).toBe("INVESTIGATE");
});

test("low adoption alone is not churn. Decline requires comparable history and support",()=>{
  const p=demo("A");
  expect(detectSignals(p).signals.some(s=>s.signal_type==="POTENTIAL_CHURN")).toBe(false);
  p.usage.unshift({...p.usage[0],snapshot_id:"earlier",period_start:"2026-01-04T00:00:00Z",
    period_end:p.usage[0].period_start,active_users:15});
  const complaint=getCustomerProfile("cus_2","synthetic").complaints[0];
  p.complaints=[{...complaint,customer_id:p.customer.customer_id}];
  p.evidence=p.complaints;
  expect(decide(p).action).toBe("RETAIN");
  expect(p.customer.customer_status).toBe("active");
  p.complaints[0].evidence_quality="low";
  expect(detectSignals(p).signals.some(s=>s.signal_type==="POTENTIAL_CHURN")).toBe(false);
});

test("profile identity, timeline order and anonymous evidence isolation",()=>{
  const h=getCustomerHistory("cus_3","synthetic");
  expect(h.profile.company?.company_id).toBe("co_3");
  expect(h.evidence).toEqual(h.profile.evidence);
  expect(h.timeline.map(x=>Date.parse(x.timestamp))).toEqual(h.timeline.map(x=>Date.parse(x.timestamp)).sort((a,b)=>a-b));
  expect(()=>buildCustomerProfile({...h.profile,customer:null})).toThrow();
  expect(()=>buildCustomerProfile({...h.profile,evidence:[getEvidenceById("VKT-E045")]})).toThrow();
  expect(()=>getCustomerProfile("cus_3")).toThrow();
  expect(getEvidenceById("VKT-E045").customer_id).toBeNull();
});

test("research groups have traceable sources, limitations, and explicit conflicts",()=>{
  const groups=researchIntelligence();
  expect(groups).toHaveLength(12);
  for(const g of groups) {
    expect(g.evidence_count).toBe(g.positive+g.negative+g.neutral+g.mixed);
    const ids=g.evidence_ids.map(id=>getEvidenceById(id).source_id);
    expect(new Set(ids).size).toBe(g.unique_source_count);
    for(const id of ids) expect(g.source_urls).toContain(getSourceById(id).url);
    expect(g.limitations.length).toBeGreaterThan(1);
  }
  expect(groups[0].contradictions).toContainEqual(["VKT-E052","VKT-E004"]);
  expect(reportedCompanies()).toHaveLength(7);
});
