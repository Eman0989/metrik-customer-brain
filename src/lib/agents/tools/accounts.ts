import { metrikDemoV2, previewAccounts, previewRevenue } from "@/mocks/preview-v2";
import type { ChatScope } from "@/types/chat";
import { accountIds, factsFor, cohort } from "../../intelligence/datasets";
import { getCustomerProfile, getCustomerTimeline } from "../../memory/customer-memory";
import { detectSignals } from "../../intelligence/signal-engine";
import { decide } from "../../intelligence/decision-engine";
import { contribution } from "../../profitability/contribution";
import { monthlyRevenue } from "../../profitability/recurring";
import { simulateCapacity, percentageToRate } from "../../simulation/capacity";
import { accountReview, getRecommendedWorkflows } from "../../knowledge/part5/tools";

const data = metrikDemoV2.data;
export function customers(scope: ChatScope) {
  return accountIds(scope).map((id) => {
    const c =
      scope === "preview_v2"
        ? data.customers.find((x) => x.customer_id === id)!
        : getCustomerProfile(id, "synthetic").customer;
    return {
      customer_id: id,
      display_name: c.display_name ?? id,
      industry: c.industry,
      status: c.customer_status,
    };
  });
}
export function account(scope: ChatScope, id: string) {
  const f = factsFor(id, scope);
  const same = (x: { customer_id: string }) => x.customer_id === id;
  const p = scope === "synthetic" ? getCustomerProfile(id, "synthetic") : undefined;
  const a = scope === "preview_v2" ? previewAccounts.find(same) : undefined;
  const u = p ? p.usage.at(-1) : data.usage.find(same);
  const d = p ? p.discovery.at(-1) : data.discovery.find(same);
  const name = p?.customer.display_name ?? a?.display_name ?? id;
  const metrics = {
    customer_id: id,
    name,
    status: f.customer_status,
    industry: f.industry,
    period: f.usage_period,
    active_users: u?.active_users ?? null,
    expected_users: d?.expected_users ?? null,
    consumed: u?.credits_consumed ?? null,
    allocated: u?.total_credits ?? null,
    consumption_rate: f.consumption_rate,
    adoption_rate: f.adoption_rate,
    task_success_rate: f.task_success_rate,
    failure_rate: f.failure_rate,
    evidence_ids: f.evidence_ids,
  };
  const recommendations = p ? [decide(p)] : a!.recommendations;
  return {
    metrics,
    recommendations,
    read(op: string) {
      switch (op) {
        case "profile":
          return {
            ...metrics,
            objectives: f.objectives,
            use_cases: f.use_cases,
            company: p?.company ?? null,
          };
        case "history":
          return (p ? getCustomerTimeline(id, "synthetic") : a!.timeline).slice(-6);
        case "evidence":
          return f.evidence_ids.slice(0, 6);
        case "signals":
          return p ? detectSignals(p).signals.slice(0, 6) : [];
        case "recommendations":
          return recommendations.slice(0, 4);
        case "value":
          return accountReview(id, scope);
        case "workflows":
          return getRecommendedWorkflows(id, scope).slice(0, 3);
        case "finance":
          return p
            ? contribution(p.profitability.at(-1))
            : {
                currency: a!.currency,
                preview: a!.preview_contribution,
                full: a!.full_contribution,
                missing: a!.missing_financial_fields,
                revenue_basis: a!.revenue_basis,
                subscription_revenue: a!.subscription_revenue,
              };
        case "usage":
          return p
            ? detectSignals(p).analysis.metrics
            : {
                ...metrics,
                credits_per_successful_task: a!.credits_per_successful_task,
                credits_per_active_user: a!.credits_per_active_user,
                adoption_gap: a!.adoption_gap,
              };
        default:
          throw Error("Unknown operation");
      }
    },
    project(target: number | undefined, pct: number) {
      const target_active_users = target ?? metrics.expected_users;
      return {
        target_active_users,
        optimization_percent: pct,
        ...simulateCapacity({
          target_active_users,
          active_users: metrics.active_users,
          credits_consumed: metrics.consumed,
          allocated_credits: metrics.allocated,
          optimization_rate: percentageToRate(pct),
        }),
      };
    },
  };
}
export function recurring(s: ChatScope) {
  if (s === "preview_v2") return previewRevenue;
  const rows = cohort(s);
  if (
    !rows.length ||
    rows.some((r) => r.currency !== "USD" || !r.period) ||
    new Set(rows.map((r) => r.period)).size !== 1
  )
    return { active_mrr: null };
  return monthlyRevenue(rows);
}
export function contrast(s: ChatScope) {
  const rows = accountIds(s).map((id) => account(s, id).metrics);
  for (const a of rows) {
    const b = rows.find(
      (b) =>
        a.period &&
        a.period === b.period &&
        a.consumed !== null &&
        a.consumed === b.consumed &&
        a.allocated === b.allocated &&
        a.task_success_rate !== null &&
        b.task_success_rate !== null &&
        a.task_success_rate !== b.task_success_rate,
    );
    if (b) return [a, b];
  }
  return [];
}
