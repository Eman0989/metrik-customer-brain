import { divide } from "../intelligence/ratios";

type Input = number | null | undefined;
function nonnegative(value: Input): value is number {
  return value != null && Number.isFinite(value) && value >= 0;
}

export function percentageToRate(pct: Input) {
  return nonnegative(pct) && pct <= 100 ? pct / 100 : null;
}

export function projectedCredits(consumed: Input, active: Input, target: Input, optimization_rate: Input) {
  const perUser = divide(consumed,active);
  if (perUser === null || perUser < 0 || !nonnegative(target) ||
      !nonnegative(optimization_rate) || optimization_rate > 1) return null;
  const credits = perUser * target * (1 - optimization_rate);
  return Number.isFinite(credits) ? credits : null;
}

export function capacityShortfall(projected: Input, allocated: Input) {
  return nonnegative(projected) && nonnegative(allocated) ? Math.max(0,projected-allocated) : null;
}

export function simulateCapacity(input: {
  credits_consumed: Input; active_users: Input; target_active_users: Input;
  allocated_credits: Input; optimization_rate: Input;
}) {
  const { credits_consumed, active_users, target_active_users, allocated_credits, optimization_rate } = input;
  const projected_credits = projectedCredits(credits_consumed,active_users,target_active_users,optimization_rate);
  return {
    claim_status:"hypothetical" as const, projected_credits,
    capacity_shortfall:capacityShortfall(projected_credits,allocated_credits),
  };
}

export function previewCapacity(usage: {active_users: Input; total_credits: Input; credits_consumed: Input},
  expected_users: Input, assumptions: {
    target_adoption_pct: Input; credit_reduction_pct: Input; plan_capacity_multiplier: Input;
  }) {
  const adoption = percentageToRate(assumptions.target_adoption_pct);
  const multiplier = assumptions.plan_capacity_multiplier;
  const allocated = nonnegative(usage.total_credits) && nonnegative(multiplier) ? usage.total_credits * multiplier : null;
  return simulateCapacity({
    active_users:usage.active_users, credits_consumed:usage.credits_consumed,
    target_active_users:nonnegative(expected_users) && adoption !== null ? expected_users * adoption : null,
    allocated_credits:allocated, optimization_rate:percentageToRate(assumptions.credit_reduction_pct),
  });
}
