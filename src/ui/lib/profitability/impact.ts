import { z } from "zod";
import { monthlyRevenue } from "./recurring";
import { sumMinorUnits, contributionFromTotals } from "./contribution";
const rate = z.number().min(0).max(1);
const cents = z.int().nonnegative();
export const Assumptions = z.strictObject({
  recovery_rate: rate,
  expansion_rate: rate,
  incremental_cents: cents,
  retention_rate: rate,
  optimisation_rate: rate,
  manual_minutes: z.number().min(0).max(1440),
  assisted_minutes: z.number().min(0).max(1440),
  monthly_frequency: z.int().min(0).max(1000),
  hourly_cents: cents,
});
export type Inputs = z.infer<typeof Assumptions>;
export const presets = {
  conservative: scenario(0.1, 10),
  base: scenario(0.25, 15),
  optimistic: scenario(0.4, 20),
};
function scenario(rate: number, manual_minutes: number) {
  return {
    recovery_rate: rate,
    expansion_rate: rate,
    incremental_cents: 10000,
    retention_rate: rate,
    optimisation_rate: rate / 2,
    manual_minutes,
    assisted_minutes: 5,
    monthly_frequency: 1,
    hourly_cents: 5000,
  };
}
type Row = Parameters<typeof monthlyRevenue>[0][number] & {
  action: string | null;
  contribution: number | null;
  infrastructure: number | null;
  evidence_ids: string[];
};
export function measure(
  rows: Row[],
  prospects: { prospect_id: string; decision: string; evidence_ids: string[] }[],
) {
  const revenue = monthlyRevenue(rows);
  if (new Set(prospects.map((p) => p.prospect_id)).size !== prospects.length)
    throw Error("Duplicate opportunity");
  for (const r of rows) {
    cents.nullable().parse(r.infrastructure);
    z.int().nullable().parse(r.contribution);
    cents.nullable().parse(r.subscription_revenue);
  }
  const active = rows.filter((r) => ["active", "reactivated"].includes(r.customer_status));
  const optimise = active.filter((r) => r.action === "OPTIMISE" || r.action === "RETAIN");
  const recovery = rows.filter((r) => r.customer_status === "cancelled" && r.action === "RECOVER");
  const expand = active.filter((r) => r.action === "EXPAND");
  const losses = active.filter((r) => r.contribution !== null && r.contribution < 0);
  const ids = (a: Row[]) => a.map((r) => r.customer_id);
  const total = (a: Row[], key: "infrastructure" | "subscription_revenue" | "contribution") =>
    rows.length ? sumMinorUnits(...a.map((r) => r[key])) : null;
  const contacts = prospects.filter((p) => p.decision === "CONTACT");
  return {
    ...revenue,
    accounts: rows.length,
    observed_negative_cents:
      losses.length || active.some((r) => r.contribution !== null)
        ? total(losses, "contribution")
        : null,
    negative_contribution_cents: active.some((r) => r.contribution === null)
      ? null
      : total(losses, "contribution"),
    unknown_contribution: ids(active.filter((r) => r.contribution === null)),
    exposure_cents: total(optimise, "subscription_revenue"),
    eligible_infrastructure_cents: total(optimise, "infrastructure"),
    recoverable_history_cents: total(recovery, "subscription_revenue"),
    expansion_accounts: rows.length ? expand.length : null,
    outbound_count: contacts.length,
    contacts,
    cohorts: {
      exposure: ids(optimise),
      recovery: ids(recovery),
      expansion: ids(expand),
      losses: ids(losses),
    },
    records: rows,
    realised_impact: null,
  };
}
export function simulateImpact(m: ReturnType<typeof measure>, input: Inputs) {
  const a = Assumptions.parse(input);
  const scale = (value: number | null, factor: number) =>
    value === null ? null : cents.parse(Math.round(value * factor));
  const { hours_saved: hours, capacity_value_cents } = reviewCapacity(
    m.accounts ? m.accounts * a.monthly_frequency : null,
    a.manual_minutes,
    a.assisted_minutes,
    a.hourly_cents,
  );
  const opportunity = scale(m.expansion_accounts, a.incremental_cents);
  return {
    status: "hypothetical" as const,
    assumptions: a,
    expected_recovery_cents: scale(m.recoverable_history_cents, a.recovery_rate),
    expansion_opportunity_cents: opportunity,
    expected_expansion_cents: scale(opportunity, a.expansion_rate),
    potential_retained_cents: scale(m.exposure_cents, a.retention_rate),
    potential_infrastructure_savings_cents: scale(
      m.eligible_infrastructure_cents,
      a.optimisation_rate,
    ),
    hours_saved: hours,
    capacity_value_cents,
  };
}

export function reviewCapacity(
  reviews: number | null,
  manual: number | null,
  assisted: number | null,
  hourly: number | null,
) {
  const count = cents.nullish().parse(reviews);
  const minutes = z.number().min(0).max(1440).nullish();
  const before = minutes.parse(manual),
    after = minutes.parse(assisted);
  const cost = cents.nullish().parse(hourly);
  const hours_saved =
    count == null || before == null || after == null ? null : (count * (before - after)) / 60;
  const value = hours_saved == null || cost == null ? null : hours_saved * cost;
  return {
    status: "hypothetical" as const,
    hours_saved,
    capacity_value_cents: value === null ? null : z.int().parse(Math.round(value)),
    annual_capacity_value_cents: value === null ? null : z.int().parse(Math.round(value * 12)),
  };
}

export const scenarioInputs = z.strictObject({
  infrastructure_reduction: rate.nullish(),
  expanded_price_cents: cents.nullish(),
  recovery_probability: rate.nullish(),
  monthly_reviews: cents.nullish(),
  manual_minutes: z.number().min(0).max(1440).nullish(),
  assisted_minutes: z.number().min(0).max(1440).nullish(),
  hourly_cents: cents.nullish(),
});
export type ScenarioInputs = z.input<typeof scenarioInputs>;
type AccountCase = {
  customer_id: string;
  customer_status: string;
  currency: string | null;
  subscription_revenue: number | null;
  infrastructure: number | null;
  support_cost: number | null;
  action: string | null;
  evidence_ids: string[];
};
export function accountScenarios(accounts: AccountCase[], input: ScenarioInputs) {
  const a = scenarioInputs.parse(input);
  const seen = new Set<string>();
  const annual = (v: number | null) => (v === null ? null : z.int().parse(v * 12));
  const cases = accounts.map((row) => {
    if (!row.customer_id || seen.has(row.customer_id)) throw Error("Duplicate or unknown account");
    seen.add(row.customer_id);
    if (row.currency !== "USD") throw Error("USD required");
    const amount = cents.nullish();
    const revenue = amount.parse(row.subscription_revenue) ?? null,
      infra = amount.parse(row.infrastructure) ?? null,
      support = amount.parse(row.support_cost) ?? null;
    const base = { customer_id: row.customer_id, evidence_ids: row.evidence_ids };
    if (row.customer_status === "cancelled" && row.action === "RECOVER") {
      return {
        ...base,
        kind: "RECOVER" as const,
        historical_monthly_cents: revenue,
        eligibility: "requires_verification",
        weighted_monthly_if_eligible_cents:
          revenue === null || a.recovery_probability == null
            ? null
            : Math.round(revenue * a.recovery_probability),
      };
    }
    if (row.customer_status !== "active") throw Error("Account unavailable for active scenarios");
    if (row.action === "EXPAND") {
      const price = a.expanded_price_cents ?? null;
      if (revenue !== null && price !== null && price < revenue)
        throw Error("Expected an expansion price");
      const increment = revenue === null || price === null ? null : price - revenue;
      return {
        ...base,
        kind: "GROW" as const,
        current_monthly_cents: revenue,
        expanded_monthly_cents: price,
        incremental_monthly_cents: increment,
        annual_incremental_cents: annual(increment),
      };
    }
    if (row.action !== "OPTIMISE") throw Error("Unsupported account opportunity");
    const current = contributionFromTotals(revenue, sumMinorUnits(infra, support));
    const reduced =
      infra === null || a.infrastructure_reduction == null
        ? null
        : Math.round(infra * (1 - a.infrastructure_reduction));
    const projected = contributionFromTotals(revenue, sumMinorUnits(reduced, support));
    const change =
      projected.contribution === null || current.contribution === null
        ? null
        : projected.contribution - current.contribution;
    return {
      ...base,
      kind: "PROTECT" as const,
      exposure_cents: revenue,
      current_contribution_cents: current.contribution,
      projected_infrastructure_cents: reduced,
      projected_contribution_cents: projected.contribution,
      projected_margin_pct: projected.contribution_margin,
      monthly_improvement_cents: change,
      annual_improvement_cents: annual(change),
    };
  });
  return {
    status: "hypothetical",
    currency: "USD",
    data_origin: "synthetic",
    assumptions: a,
    accounts,
    cases,
    operations: reviewCapacity(
      a.monthly_reviews ?? null,
      a.manual_minutes ?? null,
      a.assisted_minutes ?? null,
      a.hourly_cents ?? null,
    ),
    realised: null,
  };
}
