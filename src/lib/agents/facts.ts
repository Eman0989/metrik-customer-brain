// Only display fields derived from trusted reads. No arithmetic on generated text.
const units: Record<string, string> = {
  consumption_rate: "%",
  task_success_rate: "%",
  adoption_rate: "%",
  failure_rate: "%",
  contribution_margin: "%",
  average_task_success: "%",
  average_adoption: "%",
  optimization_percent: "%",
  contribution: "cents",
  subscription_revenue: "cents",
  active_mrr: "cents",
  net_value_cents: "cents",
  active_users: "users",
  expected_users: "users",
  target_users: "users",
  target_active_users: "users",
  adoption_gap: "users",
  consumed: "credits",
  allocated: "credits",
  projected_credits: "credits",
  capacity_shortfall: "credits",
  financial_sample_size: "accounts",
  active_customer_count: "accounts",
  rank: "rank",
  score: "points",
  evidence_count: "records",
  tasks_attempted: "tasks",
  tasks_failed: "tasks",
};
export function display(value: number | null, unit: string, currency = "USD") {
  if (value === null) return "unknown";
  if (unit === "cents")
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(value / 100);
  return String(Number(value.toFixed(2))) + (unit === "%" ? "%" : "");
}
export function measurements(row: unknown, ref: string, basis: string, limitations: string) {
  if (!row || typeof row !== "object") return [];
  const data = row as Record<string, unknown>;
  const currency = typeof data.currency === "string" ? data.currency : "USD";
  return Object.entries(data).flatMap(([metric, value]) => {
    const unit = units[metric];
    if (!unit || !(value === null || (typeof value === "number" && Number.isFinite(value))))
      return [];
    return [
      {
        metric,
        value,
        unit,
        currency: unit === "cents" ? currency : undefined,
        display: display(value, unit, currency),
        evidence_ref: ref,
        calculation_basis: basis,
        claim_status:
          value === null
            ? "unknown"
            : /simulat|capacity|estimate/i.test(basis)
              ? "hypothetical"
              : "derived",
        limitations,
      },
    ];
  });
}
export type Fact = ReturnType<typeof measurements>[number];
// Numeric prose is server-rendered. Only allow narrowly typed restatements with exact order and units.
export function verifiedProse(text: string, facts: Fact[]) {
  const clean = text.replace(/(?<=\d),(?=\d{3}\b)/g, "").trim();
  if (
    /\b(?:guaranteed|certainly|definitely|verified ROI|I (?:sent|cancelled|upgraded)|double|triple|half|twice|hundred|thousand|million|percent|dollars?|zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)\b/i.test(
      clean,
    )
  )
    return false;
  if (!/[\p{N}$€£%]/u.test(clean)) return true;
  const matches = (key: string, n: string) =>
    facts.some((f) => f.metric === key && f.value === Number(n));
  const capacity = clean.match(
    /^(?:For this billing period, )?(\d+) credits would leave a (\d+) credit shortfall\.?$/i,
  );
  if (capacity)
    return matches("projected_credits", capacity[1]) && matches("capacity_shortfall", capacity[2]);
  const pair = clean.match(
    /^(?:Synthetic )?task success (?:was|is) (\d+(?:\.\d+)?)% and (\d+(?:\.\d+)?)%\.?$/i,
  );
  const success = facts.filter((f) => f.metric === "task_success_rate");
  return !!pair && success.length === 2 && success.every((f, i) => f.value === Number(pair[i + 1]));
}
