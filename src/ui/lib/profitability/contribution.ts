import { ProfitabilitySchema, type Profitability } from "../../types";

export function sumMinorUnits(...amounts: (number | null | undefined)[]) {
  if (amounts.some(x => x == null)) return null;
  const result = amounts.reduce<bigint>((n,x) => n + BigInt(x!),BigInt(0));
  if (!Number.isSafeInteger(Number(result))) throw RangeError("Minor unit overflow");
  return Number(result);
}

export function contributionFromTotals(revenue:number|null, costs:number|null) {
  const amount = costs === null ? null : sumMinorUnits(revenue,-costs);
  return { contribution:amount, contribution_margin:amount !== null && revenue !== null && revenue > 0
    ? amount/revenue*100 : null };
}

// Each record has exactly one settlement currency and one reporting period.
export function contribution(input?: Profitability) {
  const p = input && ProfitabilitySchema.parse(input);
  const fields = ["subscription_revenue","additional_revenue","infrastructure_cost",
    "support_cost","other_variable_cost","currency"] as const;
  const missing_fields = fields.filter(key => p?.[key] == null);
  const revenue = sumMinorUnits(p?.subscription_revenue,p?.additional_revenue);
  const costs = sumMinorUnits(p?.infrastructure_cost,p?.support_cost,p?.other_variable_cost);
  const {contribution:amount, contribution_margin} = contributionFromTotals(revenue,costs);
  return {
    currency:p?.currency ?? null, total_revenue:revenue, total_variable_cost:costs,
    contribution:amount, contribution_margin,
    data_completeness:(fields.length-missing_fields.length)/fields.length, missing_fields,
    classification:amount === null ? "UNKNOWN" : amount > 0 ? "POSITIVE_CONTRIBUTION" :
      amount < 0 ? "NEGATIVE_CONTRIBUTION" : "BREAK_EVEN",
    explanation:amount === null ? "Calculation incomplete. Missing " + missing_fields.join(", ") :
      "Subscription plus additional revenue less infrastructure, support and other variable costs in minor units." +
      (revenue !== null && revenue <= 0 ? " No margin at nonpositive revenue." : ""),
  };
}
