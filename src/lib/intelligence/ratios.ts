import type { UsageSnapshot } from "../../types";

type Value = number | null | undefined;
export function divide(n: Value, d: Value, scale = 1) {
  if (n == null || d == null || d <= 0 || !Number.isFinite(d)) return null;
  const result = n / d * scale;
  return Number.isFinite(result) ? result : null;
}

export function usageRatios(active: Value, expected: Value, consumed: Value, allowance: Value) {
  return {
    adoption_rate: divide(active,expected,100),
    adoption_gap: expected != null && active != null ? expected-active : null,
    consumption_rate: divide(consumed,allowance,100),
    credits_per_active_user: divide(consumed,active),
  };
}

type Tasks = Pick<UsageSnapshot,"tasks_attempted"|"tasks_failed"|"tasks_successful"|"credits_consumed">;
export function taskRatios(u?: Tasks | null) {
  return {
    task_success_rate: divide(u?.tasks_successful,u?.tasks_attempted,100),
    failure_rate: divide(u?.tasks_failed,u?.tasks_attempted,100),
    // Operational efficiency proxy only. Credits are not provider costs or realized value.
    credits_per_successful_task: divide(u?.credits_consumed,u?.tasks_successful),
  };
}
