import { expect,test } from "vitest";
import { percentageToRate, simulateCapacity, capacityShortfall } from "@/lib/simulation/capacity";
import { taskRatios, usageRatios } from "@/lib/intelligence/ratios";
import { monthlyRevenue } from "@/lib/profitability/recurring";
import { contributionFromTotals } from "@/lib/profitability/contribution";

const base={active_users:5,credits_consumed:28000,target_active_users:20,allocated_credits:40000,optimization_rate:0};

test.each([[0,112000,72000],[20,89600,49600],[100,0,0]])("optimisation %i percent",(pct,credits,shortfall)=>{
  expect(simulateCapacity({...base,optimization_rate:percentageToRate(pct)})).toEqual({
    claim_status:"hypothetical",projected_credits:credits,capacity_shortfall:shortfall,
  });
});

test.each([-1,101,NaN,Infinity,null])("invalid percentage %s",pct=>{
  expect(percentageToRate(pct)).toBeNull();
});

test.each([{active_users:0},{active_users:null},{target_active_users:null},{credits_consumed:null},
  {optimization_rate:1.1},{optimization_rate:-0.01},{optimization_rate:null}])("unknown projection %j",override=>{
  expect(simulateCapacity({...base,...override})).toMatchObject({projected_credits:null,capacity_shortfall:null});
});

test("capacity is separate from consumption and cannot produce a negative shortfall",()=>{
  expect(simulateCapacity({...base,allocated_credits:null})).toMatchObject({projected_credits:112000,capacity_shortfall:null});
  expect(capacityShortfall(100,120)).toBe(0);
  expect(capacityShortfall(100,0)).toBe(100);
  expect(simulateCapacity({...base,target_active_users:0}).projected_credits).toBe(0);
});

test("unknown and zero denominators remain distinct from zero observations",()=>{
  expect(usageRatios(0,0,0,0)).toEqual({adoption_gap:0,adoption_rate:null,consumption_rate:null,credits_per_active_user:null});
  expect(usageRatios(null,10,null,40000)).toMatchObject({adoption_rate:null,adoption_gap:null,consumption_rate:null});
  expect(taskRatios({tasks_attempted:0,tasks_failed:0,tasks_successful:0,credits_consumed:0})).toEqual({
    task_success_rate:null,failure_rate:null,credits_per_successful_task:null});
  expect(taskRatios(null).task_success_rate).toBeNull();
  expect(usageRatios(0,10,0,40000)).toMatchObject({adoption_rate:0,consumption_rate:0});
  expect(contributionFromTotals(0,300)).toEqual({contribution:-300,contribution_margin:null});
  expect(contributionFromTotals(-100,300).contribution_margin).toBeNull();
  expect(contributionFromTotals(200,null).contribution).toBeNull();
});

test("missing active revenue propagates but missing historical revenue cannot change active MRR",()=>{
  const active={customer_id:"a",customer_status:"active" as const,currency:"USD",subscription_revenue:100};
  const former={...active,customer_id:"b",customer_status:"cancelled" as const,subscription_revenue:null};
  expect(monthlyRevenue([active,former])).toMatchObject({active_mrr:100,cancelled_last_paid_revenue:null});
  expect(monthlyRevenue([former]).active_mrr).toBe(0);
  expect(monthlyRevenue([{...active,subscription_revenue:null}]).active_mrr).toBeNull();
  expect(()=>monthlyRevenue([active,active])).toThrow();
  expect(()=>monthlyRevenue([{...active,currency:"EUR"}])).toThrow();
  expect(()=>monthlyRevenue([{...active,subscription_revenue:1.2}])).toThrow();
});
