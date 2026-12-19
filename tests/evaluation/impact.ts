import { metrikDemoV2, previewAccounts } from "../../src/mocks/preview-v2";
import v4 from "../../src/mocks/metrik-outbound-v4.json";
import { measure, simulateImpact, presets } from "../../src/lib/profitability/impact";
import { simulateCapacity } from "../../src/lib/simulation/capacity";
const d = metrikDemoV2.data,
  p = v4.data.part7;
const measurements = measure(
  previewAccounts.map((a) => {
    const r = a.recommendations[0];
    return {
      customer_id: a.customer_id,
      customer_status: a.customer_status,
      currency: a.currency,
      subscription_revenue: a.subscription_revenue,
      contribution: a.preview_contribution.contribution,
      infrastructure:
        d.profitability.find((f) => f.customer_id === a.customer_id)?.infrastructure_cost ?? null,
      action: r?.action ?? null,
      evidence_ids: r?.evidence_ids ?? [],
    };
  }),
  p.ranked_opportunities.map(({ prospect_id, decision, evidence_ids }) => ({
    prospect_id,
    decision,
    evidence_ids,
  })),
);
const u = d.usage.find((x) => x.customer_id === "C1")!;
export const impact = {
  period: metrikDemoV2.meta.period,
  as_of: p.as_of,
  measurements,
  scenarios: Object.fromEntries(
    Object.entries(presets).map(([k, v]) => [k, simulateImpact(measurements, v)]),
  ),
  examples: previewAccounts
    .filter((a) => ["C1", "C2", "C3"].includes(a.customer_id))
    .map(
      ({
        customer_id,
        consumption_rate,
        task_success_rate,
        adoption_rate,
        preview_contribution,
      }) => ({
        customer_id,
        consumption_rate,
        task_success_rate,
        adoption_rate,
        ...preview_contribution,
      }),
    ),
  capacity: [
    [20, 0],
    [10, 0.2],
  ].map(([target_active_users, optimization_rate]) => ({
    customer_id: u.customer_id,
    target_active_users,
    optimization_rate,
    ...simulateCapacity({
      ...u,
      allocated_credits: u.total_credits,
      target_active_users,
      optimization_rate,
    }),
  })),
  network: {
    prospects: p.prospects.length,
    employees: p.employees.length,
    relationships: p.relationships.length,
    signals: p.buying_signals.length,
    decisions: Object.fromEntries(
      ["CONTACT", "INVESTIGATE", "MONITOR", "DO_NOT_CONTACT"].map((k) => [
        k,
        p.ranked_opportunities.filter((o) => o.decision === k).length,
      ]),
    ),
  },
  limitations: [
    "Synthetic preview only. Contribution excludes unreported costs. Losses cover measured accounts only.",
    "Exposure is active OPTIMISE or RETAIN revenue, not predicted churn. Recovery needs verification.",
    "No measured intervention outcomes. Do not add scenario amounts to MRR or to one another.",
  ],
};
