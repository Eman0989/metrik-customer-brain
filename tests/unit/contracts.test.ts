import { expect, test } from "vitest";
import * as s from "@/types";
import { mockSimulate } from "@/mocks";
import demo from "../fixtures/expansion.json";
import champion from "../fixtures/champion.json";
import sparse from "../fixtures/insufficient.json";
import network from "../fixtures/network.json";

const usage = demo.usage[0];
const time = demo.customer.created_at;

test("strict records reject unknown fields and invalid enums", () => {
  expect(s.CustomerSchema.parse(demo.customer)).toEqual(demo.customer);
  expect(s.CustomerSchema.safeParse({ ...demo.customer, risk: true }).success).toBe(false);
  expect(s.CustomerSchema.safeParse({ ...demo.customer, customer_status: "at_risk" }).success).toBe(false);
});

test("unknown churn and missing measurements stay unknown", () => {
  const customer = s.CustomerSchema.parse(sparse.customer);
  expect(customer.customer_status).toBe("unknown");
  expect(customer.cancellation_date).toBeNull();
  expect(s.UsageSnapshotSchema.parse({ ...usage, active_users: null }).active_users).toBeNull();
  expect(s.EmployeeSchema.parse(network.employees[0]).network_authorised).toBeNull();
  expect(s.CustomerSchema.safeParse({ ...customer, customer_id: undefined }).success).toBe(false);
});

test.each([-1, 0.5])("rejects invalid counts %s", tasks_failed => {
  expect(s.UsageSnapshotSchema.safeParse({ ...usage, tasks_failed }).success).toBe(false);
});

test("only terminal task states are mutually exclusive", () => {
  expect(s.UsageSnapshotSchema.safeParse({ ...usage, tasks_retried: 10 }).success).toBe(true);
  expect(s.UsageSnapshotSchema.safeParse({ ...usage, tasks_abandoned: 1 }).success).toBe(false);
  expect(s.UsageSnapshotSchema.safeParse({ ...usage, tasks_failed: null, tasks_successful: 101 }).success).toBe(false);
});

test.each([-0.01, 1.01, NaN])("rejects confidence %s", confidence => {
  expect(s.SignalSchema.safeParse({ ...demo.signals[0], confidence }).success).toBe(false);
});

test("checks ISO timestamps and period order", () => {
  for (const value of ["yesterday", "2026-02-30T00:00:00Z", "2026-02-01T10:00:00"]) {
    expect(s.IsoDateTimeSchema.safeParse(value).success).toBe(false);
  }
  expect(s.UsageSnapshotSchema.safeParse({ ...usage, period_end: usage.period_start }).success).toBe(false);
});

test("anonymous claims retain independent origin, quality and status", () => {
  const evidence = s.EvidenceSchema.parse({ ...network.evidence, claim_status: "observed" });
  expect(evidence.customer_id).toBeNull();
  expect(evidence.data_origin).toBe("synthetic");
  expect(evidence.evidence_quality).toBeNull();
  expect(s.DataOriginSchema.safeParse("observed").success).toBe(false);
  expect(s.ClaimStatusSchema.safeParse("synthetic").success).toBe(false);
});

test("allows unavailable costs and signed integer money with currency", () => {
  const record = champion.profitability[0];
  expect(s.ProfitabilitySchema.parse({ ...record, infrastructure_cost: null }).infrastructure_cost).toBeNull();
  expect(s.ProfitabilitySchema.safeParse({ ...record, currency: null }).success).toBe(false);
  expect(s.MoneySchema.safeParse({ amount_minor: 1.2, currency: "USD" }).success).toBe(false);
  expect(s.MoneySchema.safeParse({ amount_minor: -10, currency: "USD" }).success).toBe(true);
});

test("projections cannot be submitted as observed interventions", () => {
  expect(s.SimulationSchema.safeParse({ ...mockSimulate.data, claim_status: "observed" }).success).toBe(false);
  expect(s.InterventionSchema.safeParse(mockSimulate.data).success).toBe(false);
  const event = { intervention_id: "int_3", recommendation_id: "rec_3", action: "ONBOARD",
    execution_status: "executed", executed_at: time, baseline_metrics: null,
    observed_metrics: { active_users: 5 }, measurement_period: null, outcome: null, evidence_ids: ["ev_3"] };
  expect(s.InterventionSchema.parse(event)).toEqual(event);
  expect(s.InterventionSchema.safeParse({ ...event, execution_status: "pending" }).success).toBe(false);
  expect(s.InterventionSchema.safeParse({ ...event, projected_metrics: {} }).success).toBe(false);
});

test("commission accepts unknown amounts without computing them", () => {
  expect(s.CommissionSchema.parse({ commission_id: "commission_6", employee_id: "emp_a",
    prospect_id: "pros_6", attributed_revenue: null, commission_amount: null, currency: "USD",
    commission_status: "pending", attribution_date: null }).commission_amount).toBeNull();
});

test("rejects unsafe knowledge paths and duplicate references", () => {
  for (const path of ["/root", "../secret", "a/../secret", "a//b"]) {
    expect(s.RelativeFilePathSchema.safeParse(path).success).toBe(false);
  }
  expect(s.EvidenceIdsSchema.safeParse(["ev_3", "ev_3"]).success).toBe(false);
});

test("validates normalized query options and error envelopes", () => {
  const query = { page: 1, page_size: 10, filters: { customer_status: "active" }, sort_by: "signup_date" };
  expect(s.CustomersRequestSchema.parse(query)).toEqual(query);
  for (const invalid of [{ page: 0 }, { page_size: 101 }, { sort_by: "secret" }, { filters: { risk: 1 } }]) {
    expect(s.CustomersRequestSchema.safeParse(invalid).success).toBe(false);
  }
  const failure = { success: false, data: null, error: { code: "not_found", message: "Missing" }, meta: mockSimulate.meta };
  expect(s.CustomerDetailResponseSchema.parse(failure)).toEqual(failure);
  expect(s.CustomerDetailResponseSchema.safeParse({ ...failure, data: {} }).success).toBe(false);
});
