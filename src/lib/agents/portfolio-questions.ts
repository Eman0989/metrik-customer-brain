import { previewAccounts } from "@/mocks/preview-v2";

// Only handle portfolio-wide requests. Specific measures and named accounts
// remain with the existing account, segment and open tool investigations.
export function portfolioIntent(q: string) {
  if (
    /\b(prospects?|outbound|segment|industry|churn|cancelled|company size|task success|adoption|credit|ROI|margin|historical|last year|last month)\b/i.test(
      q,
    )
  )
    return;
  if (
    /\b(clients?|customers?|accounts?)\b/i.test(q) &&
    /\b(contact|reach out|call|follow up|speak to|check in)\b/i.test(q) &&
    !/avoid|never|not |already|first/i.test(q)
  )
    return "checkins";
  if (
    /\b(loss[- ]making|unprofitable|negative (?:monthly )?contribution|los(?:e|ing) (?:us |the company )?money|cost(?:ing)? (?:us )?more than)\b/i.test(
      q,
    )
  )
    return "losses";
  if (
    /\b(grow|increase|raise|boost|improve|expand)\b.*\b(revenue|sales|mrr|income)\b|\b(expansion opportunities|revenue growth|upsell)\b/i.test(
      q,
    )
  )
    return "expansion";
  if (
    /\b(best|top|strongest|most profitable|most valuable|highest|largest|biggest|rank)\b/i.test(
      q,
    ) &&
    /\b(clients?|customers?|accounts?|contributors?|contribution)\b/i.test(q) &&
    !/revenue|mrr|paying|retention|satisfaction|workflow|feature|use case/i.test(q)
  )
    return "leaders";
}
export type PortfolioOp = NonNullable<ReturnType<typeof portfolioIntent>>;
export function shortlist(op: PortfolioOp) {
  const active = previewAccounts.filter((c) => c.customer_status === "active");
  const measured = active.filter((c) => c.preview_contribution.contribution !== null);
  const ranked = measured
    .map((c) => ({
      customer_id: c.customer_id,
      name: c.display_name,
      contribution: c.preview_contribution.contribution!,
      currency: c.currency,
      recommendation: c.recommendations[0],
      coverage: measured.length,
      active: active.length,
    }))
    .sort((a, b) => b.contribution - a.contribution || a.customer_id.localeCompare(b.customer_id));
  if (op === "leaders") return ranked.slice(0, 3);
  if (op === "losses")
    return ranked
      .filter((c) => c.contribution < 0)
      .reverse()
      .slice(0, 6);
  const eligible = ranked.filter(
    (c) =>
      c.recommendation && ["EXPAND", "OPTIMISE", "INVESTIGATE"].includes(c.recommendation.action),
  );
  if (op === "expansion")
    return eligible
      .filter((c) => c.recommendation.action === "EXPAND")
      .sort(
        (a, b) =>
          Number(b.recommendation.priority === "high") -
          Number(a.recommendation.priority === "high"),
      )
      .slice(0, 3);
  return eligible
    .filter((c) => c.recommendation.priority === "high")
    .sort((a, b) => a.contribution - b.contribution)
    .slice(0, 3);
}
