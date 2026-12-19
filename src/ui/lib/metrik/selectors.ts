import type { Assumptions, MetrikData, ValueItem } from "./types";

function divide(a: number | null | undefined, b: number | null | undefined) {
  return a == null || b == null || b === 0 ? null : a / b;
}
export function getCustomerView(data: MetrikData, id: string) {
  const customer = data.customers.find(x => x.customer_id === id);
  if (!customer) return null;
  const discovery = data.discovery.find(x => x.customer_id === id);
  const usage = data.usage.find(x => x.customer_id === id);
  const profitability = data.profitability.find(x => x.customer_id === id);
  const recommendations = data.recommendations.filter(x => x.customer_id === id);
  const evidence = data.evidence.filter(x => x.customer_id === id);
  const events = data.events.filter(x => x.customer_id === id).sort((a,b) => (a.date ?? "").localeCompare(b.date ?? ""));
  const part5 = data.part5?.dataset_scope === "preview_v2" ? data.part5.accounts.find(x => x.customer_id === id && x.dataset_scope === "preview_v2") : undefined;
  const segment = data.segments.find(x => x.customer_ids?.includes(id));
  const records = [customer, discovery, usage, profitability, ...recommendations, ...evidence, ...events, segment];
  const missingFields = [...new Set(records.flatMap(record => record ? Object.entries(record).filter(([,v]) => v === null).map(([k]) => k) : []))];
  return { customer, discovery, usage, profitability, recommendations, evidence, events, segment, part5, missingFields,
    creditUtilisation: divide(usage?.credits_consumed, usage?.total_credits),
    successRate: divide(usage?.tasks_successful, usage?.tasks_attempted),
    creditsPerSuccess: divide(usage?.credits_consumed, usage?.tasks_successful),
    adoption: divide(usage?.active_users, discovery?.expected_users),
    contributionMargin: divide(profitability?.contribution_amount, profitability?.subscription_revenue)
  };
}
export type CustomerView = NonNullable<ReturnType<typeof getCustomerView>>;
export function getAllCustomerViews(data: MetrikData) {
  return data.customers.flatMap(c => { const view = getCustomerView(data, c.customer_id); return view ? [view] : []; });
}
export function burnSignal(view: CustomerView) {
  return view.successRate == null ? "unknown" : view.successRate >= 0.85 ? "value" : view.successRate < 0.5 ? "struggle" : "mixed";
}
export function getValueRealisation(view: CustomerView, data: MetrikData) {
  const account = data.part5?.dataset_scope === "preview_v2"
    ? data.part5.accounts.find(a => a.customer_id === view.customer.customer_id && a.dataset_scope === "preview_v2")
    : undefined;
  const value = account?.value;
  const evidence_ids = value?.supporting_evidence_ids ?? [];
  const items = (texts: string[] | undefined): ValueItem[] => (texts ?? []).map(text => ({text, evidence_ids}));
  return {
    source: value ? "part5" as const : "unavailable" as const,
    valueClassification: value?.value_classification ?? null,
    valueEvidenceType: value?.value_evidence_type ?? null,
    value, matrix: account?.matrix ?? null, timeToValue: account?.time_to_value ?? null,
    diagnosis: account?.diagnosis ?? null, workflows: account?.workflows ?? [],
    reasonsToStay: items(value?.positive_indicators),
    reasonsToLeave: items(value?.negative_indicators),
    valueIndicators: items(value?.achieved_objectives),
    unresolvedFriction: items(value?.unmet_objectives),
    workflowSuggestions: (account?.workflows ?? []).map(w => ({text: w.recommended_workflow ?? "Unavailable", evidence_ids: w.supporting_evidence_ids})),
    nextActions: (account?.diagnosis?.corrective_actions ?? []).map(text => ({text, evidence_ids: account?.diagnosis?.evidence_ids ?? []}))
  };
}
export function getPortfolioValueRealisation(data: MetrikData) {
  const stay = new Map<string,string[]>(), leave = new Map<string,string[]>();
  for (const view of getAllCustomerViews(data)) {
    const value = getValueRealisation(view,data);
    const add = (map: Map<string,string[]>, items: ValueItem[]) => items.forEach(item => map.set(item.text,[...(map.get(item.text) ?? []),view.customer.customer_id]));
    if (value.valueClassification === "HIGH_VALUE") add(stay,value.reasonsToStay);
    if (value.valueClassification === "LOW_VALUE" || view.customer.customer_status === "cancelled") add(leave,value.reasonsToLeave);
  }
  const ranked = (map: Map<string,string[]>) => [...map].map(([text,ids]) => ({text,count:ids.length,customer_ids:ids})).sort((a,b) => b.count-a.count);
  return { reasonsToStay: ranked(stay), reasonsToLeave: ranked(leave) };
}
export function getPart5Insights(data: MetrikData) {
  const part5 = data.part5?.dataset_scope === "preview_v2" ? data.part5 : null;
  const comparable = (part5?.segments ?? []).filter(s => s.financial_sample_size >= 3 && s.customer_count > 0 && s.financial_sample_size / s.customer_count >= .75 && s.contribution_margin != null && s.currency && s.period);
  const commonBasis = new Set(comparable.map(s => `${s.currency}:${s.period}`)).size === 1;
  return {
    segments: (part5?.segments ?? []).map(segment => ({
      ...segment,
      rank: commonBasis && comparable.includes(segment)
        ? segment.rank : null
    })),
    successPatterns: part5?.success_patterns ?? [],
    investigations: part5?.negative_icp ?? [],
    recurring: part5?.recurring ?? null,
    publicReference: part5?.public_reference ?? null
  };
}
export function projectCredits(view: Pick<CustomerView,"usage"|"discovery">, assumptions: Assumptions, overrides: Partial<Assumptions> = {}) {
  const { target_adoption_pct: t, credit_reduction_pct: r, plan_capacity_multiplier: m } = { ...assumptions, ...overrides };
  const u = view.usage, expected = view.discovery?.expected_users;
  if (u?.credits_consumed == null || !u.active_users || u.total_credits == null || expected == null || t == null || r == null || m == null) return null;
  return { projected: u.credits_consumed / u.active_users * expected * t / 100 * (1-r/100), capacity: u.total_credits * m };
}
export function getOverviewTotals(data: MetrikData) {
  const active = getAllCustomerViews(data).filter(v => v.customer.customer_status === "active");
  const sum = (values: (number | null | undefined)[]) => values.some(v => v != null) ? values.reduce<number>((a,v) => a+(v ?? 0),0) : null;
  const contributions = active.map(v => v.profitability?.contribution_amount);
  return {
    revenue: data.part5?.dataset_scope === "preview_v2" ? data.part5.recurring.active_mrr : sum(active.map(v => v.profitability?.subscription_revenue)),
    contribution: sum(contributions), skipped: contributions.filter(v => v == null).length,
    risk: sum(data.recommendations.filter(r => r.impact_type === "risk").map(r => r.estimated_impact)),
    recover: sum(data.recommendations.filter(r => r.pillar === "Recover").map(r => r.estimated_impact)),
    grow: sum(data.recommendations.filter(r => r.pillar === "Grow").map(r => r.estimated_impact)),
    checks: data.recommendations.filter(r => r.pillar === "Data check").length
  };
}