import type { CustomerView } from "@ui/lib/metrik/selectors";
import { formatMoney, formatPercent } from "@ui/lib/metrik/format";
import type { Meta } from "@ui/lib/metrik/types";
export const pillars = ["Protect", "Grow", "Recover", "Data check"];
export const title = (x: string) => (x === "Data check" ? "Investigate" : x);
export const slug = (x: string) => x.toLowerCase().replace(" ", "-");
export const action = (x?: string | null) =>
  ({
    Protect: "Investigate failures",
    Grow: "Explore expansion",
    Recover: "Verify recovery eligibility",
    "Data check": "Complete missing data",
  })[x ?? ""] ?? "Review account";
export const money = (x: number | null | undefined, m: Meta) =>
  formatMoney(x, m)?.replace(/\.00$/, "").replace("-", "−") ?? null;
export function summary(v: CustomerView, meta: Meta) {
  const cents = v.profitability?.contribution_amount;
  return {
    id: v.customer.customer_id,
    name: v.customer.display_name ?? v.customer.customer_id,
    status: v.customer.customer_status,
    industry: v.customer.industry,
    rate: v.successRate,
    success: formatPercent(v.successRate),
    cents,
    amount: money(cents, meta),
    pillar: v.recommendations[0]?.pillar ?? "",
  };
}
export type Row = ReturnType<typeof summary>;
export const readable = (v?: string | null) =>
  ({
    INSUFFICIENT_EVIDENCE: "Value not yet verified",
    LOW_VALUE: "Low value signals",
    UNKNOWN_VALUE: "Unknown",
    INFERRED_VALUE: "Inferred",
    REPORTED_VALUE: "Customer reported",
    MEASURED_VALUE: "Measured",
  })[v ?? ""] ??
  v?.toLowerCase().replaceAll("_", " ") ??
  "Unknown";
