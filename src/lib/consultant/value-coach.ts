import { EstimateInputs } from "@/types/chat";
import { divide } from "../intelligence/ratios";
export const askFor =
  "Please share manual minutes per run, review minutes, runs per month, hourly cost and monthly subscription cost.";
export function estimate(input?: EstimateInputs) {
  if (!input) return { basis: "unknown", financial_return: null, question: askFor } as const;
  const x = EstimateInputs.parse(input);
  const minutes = (x.manual_minutes - x.review_minutes) * x.monthly_runs;
  const gross = Math.round((minutes * x.hourly_cost_cents) / 60);
  const net = gross - x.monthly_subscription_cents;
  if (!Number.isSafeInteger(gross) || !Number.isSafeInteger(net)) throw Error("Invalid estimate");
  return {
    basis: "customer-supplied hypothetical estimate",
    monthly_minutes: minutes,
    gross_value_cents: gross,
    net_value_cents: net,
    estimated_roi_percent: divide(net, x.monthly_subscription_cents, 100),
    currency: "USD",
    assumptions: x,
    limitation:
      "Monthly labour equivalent less subscription only. Assumes comparable quality. Cash savings are unverified.",
  } as const;
}
export function valueCoach(success: number | null, objectives: string[]) {
  return {
    objectives,
    operational_indicator: { task_success_percent: success },
    verified_outcomes: null,
    reported_benefits: null,
    financial_return: null,
    unconfirmed: ["Output acceptance", "Hours saved", "Quality after review"],
    experiment:
      "Try a repeatable task with one reviewer. Compare corrections and elapsed time against a manual example.",
    next_step: "Which task would you most like to improve?",
    measurement: "Track accepted outputs, review minutes and credits per accepted result.",
  };
}
