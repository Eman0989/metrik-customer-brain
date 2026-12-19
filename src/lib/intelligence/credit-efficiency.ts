import type { Discovery, UsageSnapshot } from "../../types";
import { taskRatios } from "./ratios";
import { thresholds } from "../../config/intelligence";
import { divide, intentReality } from "./intent-reality";

export function creditEfficiency(u?: UsageSnapshot,d?: Discovery, t = thresholds) {
  const intent = intentReality(d,u);
  const expected = new Set(intent.comparable ? d?.expected_workflows : []);
  const workflows = u?.recurring_workflows ? new Set(u.recurring_workflows) : null;
  const attempted = u?.tasks_attempted;
  const metrics = {
    ...taskRatios(u),
    retry_rate:divide(u?.tasks_retried,attempted,100),
    abandonment_rate:divide(u?.tasks_abandoned,attempted,100),
    output_acceptance_rate:divide(u?.outputs_accepted,u?.outputs_generated,100),
    credits_per_active_user:intent.credits_per_active_user,
    workflow_adoption:divide(workflows && [...workflows].filter(w=>expected.has(w)).length,expected.size,100),
    recurring_automation_usage:workflows?.size ?? null,
    complexity_mix:u?.task_complexity ?? null,
  };
  const missing_information = Object.entries(metrics).filter(([,v]) => v === null).map(([k])=>k);
  const enough = (attempted ?? 0) >= t.minAttempts;
  const highFailure = enough && (metrics.failure_rate ?? -1) >= t.failure;
  const retry = enough && (metrics.retry_rate ?? -1) >= t.retry;
  const abandonment = enough && (metrics.abandonment_rate ?? -1) >= t.abandonment;
  const productive = enough && (metrics.task_success_rate ?? -1) >= t.success &&
    (u?.outputs_generated ?? 0) >= t.minOutputs && (metrics.output_acceptance_rate ?? -1) >= t.acceptance;
  const low = intent.adoption_rate !== null && intent.adoption_rate < t.lowAdoption;
  const high = (intent.consumption_rate ?? -1) >= t.highConsumption;
  const under = intent.consumption_rate !== null && intent.consumption_rate < t.lowConsumption && low;
  const classification = highFailure && (retry || abandonment) ? "INEFFICIENT_USAGE" :
    highFailure || retry || abandonment ? "POTENTIAL_FRICTION" : under ? "UNDERUTILISED" :
    productive && low && high ? "EXPANSION_POTENTIAL" : productive ? "PRODUCTIVE_USAGE" : "INSUFFICIENT_EVIDENCE";
  const explanations = {
    INEFFICIENT_USAGE:"Frequent failures coincide with retries or abandonment.",
    POTENTIAL_FRICTION:"Failure, retry or abandonment rate crossed a review threshold.",
    UNDERUTILISED:"Both adoption and consumption are low.",
    EXPANSION_POTENTIAL:"High consumption and accepted outputs with unused seats.",
    PRODUCTIVE_USAGE:"Successful tasks and accepted outputs meet the configured minimums.",
    INSUFFICIENT_EVIDENCE:"Available measurements do not establish productivity or friction.",
  };
  return {classification,metrics,missing_information,explanation:explanations[classification],
    evidence_ids:[...new Set([...(u?.evidence_ids ?? []),...(intent.comparable ? d?.evidence_ids ?? [] : [])])],
    evidence_confidence:classification === "INSUFFICIENT_EVIDENCE" ? null :
      [metrics.task_success_rate,metrics.failure_rate,metrics.retry_rate,metrics.abandonment_rate,
        metrics.output_acceptance_rate].filter(x=>x !== null).length/5,
    limitations:["Acceptance is a proxy for value. Recurring workflows count distinct names, not runs.",
      metrics.complexity_mix ? "Compare credit costs only within the recorded complexity band." :
      "Task complexity unknown. No cost-efficiency inference from raw spend."],
    highFailure,retry,abandonment,productive,low,high,under};
}
