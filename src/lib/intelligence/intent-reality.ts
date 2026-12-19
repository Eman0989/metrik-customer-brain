import type { Discovery, UsageSnapshot } from "../../types";

import { divide, usageRatios } from "./ratios";
import { projectedCredits } from "../simulation/capacity";
export { divide } from "./ratios";

export function comparable(d?: Discovery, u?: UsageSnapshot) {
  return !!(d && u && d.customer_id === u.customer_id && d.data_origin === u.data_origin &&
    d.discovery_date && Date.parse(d.discovery_date) <= Date.parse(u.period_start) &&
    Date.parse(u.period_start) < Date.parse(u.period_end));
}

function emptyIntent() {
  return {adoption_rate:null,adoption_gap:null,consumption_rate:null,credits_per_active_user:null,
    projected_full_adoption_consumption:null,projected_capacity_percentage:null,comparable:false,
    allowance_conflict:false,projection_status:"hypothetical" as const,assumption:"No valid observation period."};
}

export function intentReality(d?: Discovery, u?: UsageSnapshot) {
  if (u && !(Date.parse(u.period_start)<Date.parse(u.period_end))) {
    return {...emptyIntent(),reasons:["Invalid observation period. All metrics unavailable."]};
  }
  const valid = comparable(d,u);
  const expected = valid ? d?.expected_users : null;
  const users = u?.active_users;
  const projected = expected != null && expected > 0 ? projectedCredits(u?.credits_consumed,users,expected,0) : null;
  const conflict = valid && d?.contracted_credit_allowance != null && u?.total_credits != null &&
    d.contracted_credit_allowance !== u.total_credits;
  const allowance = conflict ? null : u?.total_credits ?? (valid ? d?.contracted_credit_allowance : null);
  const metrics = {
    ...usageRatios(users,expected,u?.credits_consumed,allowance),
    projected_full_adoption_consumption: projected,
    projected_capacity_percentage: divide(projected,allowance,100),
  };
  const reasons = Object.entries(metrics).filter(([,v]) => v === null).map(([key]) =>
    key + ": " + (conflict && /capacity|consumption_rate/.test(key) ? "allowances disagree" :
      !valid && /adoption|projected/.test(key) ? "no matching discovery at period start" :
      "missing measurement or nonpositive denominator"));
  return {...metrics, comparable:valid, allowance_conflict:conflict, reasons,
    projection_status:"hypothetical" as const,
    assumption:"Linear scenario holding per-user credits constant for the same period."};
}
