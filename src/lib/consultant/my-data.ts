import preview from "@/mocks/metrik-demo-v2.json";
import { taskRatios, usageRatios } from "../intelligence/ratios";
import { simulateCapacity, percentageToRate } from "../simulation/capacity";
import { demoId } from "./policy";
import { thresholds } from "@/config/intelligence";
import { z } from "zod";
const own = (x: { customer_id: string }) => x.customer_id === demoId;
export function myProfile() {
  const c = preview.data.customers.find(own)!,
    d = preview.data.discovery.find(own)!;
  return {
    name: c.display_name,
    industry: c.industry,
    expected_users: d.expected_users,
    objectives: [] as string[],
    question: "Which business result would make the rollout worthwhile?",
  };
}
export function myUsage() {
  const u = preview.data.usage.find(own)!,
    expected = myProfile().expected_users;
  const ratios = usageRatios(u.active_users, expected, u.credits_consumed, u.total_credits),
    tasks = taskRatios(u);
  return {
    period: preview.meta.period,
    active_users: u.active_users,
    expected_users: expected,
    allocated: u.total_credits,
    consumed: u.credits_consumed,
    tasks_attempted: u.tasks_attempted,
    tasks_successful: u.tasks_successful,
    tasks_failed: u.tasks_failed,
    ...ratios,
    ...tasks,
    retries: null,
    workflow_breakdown: null,
    output_acceptance: null,
    concentrated:
      ratios.adoption_rate !== null &&
      ratios.adoption_rate < thresholds.lowAdoption &&
      (ratios.consumption_rate ?? 0) >= thresholds.highConsumption,
    frequent_failures:
      u.tasks_attempted !== null &&
      u.tasks_attempted >= thresholds.minAttempts &&
      (tasks.failure_rate ?? 0) >= thresholds.failure,
    guidance:
      "Task completion alone cannot show usefulness. Inspect repeated requests, unsuccessful runs and unused recurring outputs before changing a workflow. Exact causes and waste are unknown.",
  };
}
export function myHistory() {
  return {
    milestones: preview.data.events
      .filter((e) => own(e) && ["discovery", "usage"].includes(e.type))
      .map((e) => ({ date: e.date, type: e.type })),
    configured_workflows: null,
    limitation: "No individual workflow log is available.",
  };
}
export function capacity(input: unknown) {
  const a = z
    .strictObject({
      target_users: z.int().min(1).max(100000).optional(),
      optimization_percent: z.number().min(0).max(100),
    })
    .parse(input);
  const u = myUsage(),
    target = a.target_users ?? u.expected_users;
  return {
    ...simulateCapacity({
      target_active_users: target,
      optimization_rate: percentageToRate(a.optimization_percent),
      credits_consumed: u.consumed,
      active_users: u.active_users,
      allocated_credits: u.allocated,
    }),
    target_users: target,
    optimization_percent: a.optimization_percent,
    allocated: u.allocated,
    credits_per_active_user: u.credits_per_active_user,
    assumption: "Same usage per active user for one comparable period. Test a small group first.",
  };
}
