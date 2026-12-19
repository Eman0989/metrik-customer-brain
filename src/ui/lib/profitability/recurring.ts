import type { CustomerStatus } from "../../types";
import { sumMinorUnits } from "./contribution";

type MonthlyAccount = {
  customer_id:string;
  customer_status:CustomerStatus;
  currency:string | null;
  subscription_revenue:number | null;
};

// One row per account for one billing period. Historical amounts never enter active MRR.
export function monthlyRevenue(accounts: readonly MonthlyAccount[]) {
  const active: (number|null)[] = [], cancelled: (number|null)[] = [];
  const seen = new Set<string>();
  for (const row of accounts) {
    if (seen.has(row.customer_id)) throw Error("Duplicate billing account");
    seen.add(row.customer_id);
    if (row.currency !== "USD") throw Error("USD statement required");
    if (row.subscription_revenue !== null && !Number.isSafeInteger(row.subscription_revenue))
      throw Error("Expected integer cents");
    if (row.customer_status === "active" || row.customer_status === "reactivated")
      active.push(row.subscription_revenue);
    else if (row.customer_status === "cancelled") cancelled.push(row.subscription_revenue);
  }
  return {
    currency:"USD" as const, money_unit:"cents" as const,
    active_count:active.length, cancelled_count:cancelled.length,
    active_mrr:accounts.length ? sumMinorUnits(...active) : null,
    cancelled_last_paid_revenue:sumMinorUnits(...cancelled),
  };
}
