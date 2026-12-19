import { it, expect } from "vitest";
import { impact } from "./impact";
import { simulateImpact, measure, presets } from "../../src/lib/profitability/impact";
import { score, summarize, valid, violations, type Result } from "./scoring";
import { registry } from "../../src/lib/agents/tool-registry";
import { ChatRequest } from "../../src/types/chat";
import { GET as impactGet } from "../../src/app/api/impact/route";
import { GET as evalGet } from "../../src/app/api/evaluation/route";
import sample from "../../docs/examples/part8/impact.json";
import report from "../../docs/examples/part8/evaluation.json";
import fs from "node:fs";
const rows: Result[] = JSON.parse(fs.readFileSync("tests/evaluation/repeat.json", "utf8"));
const m = impact.measurements,
  a = m.records[1];
it("reconciles one period and keeps historical payments out", () =>
  expect(m).toMatchObject({
    accounts: 24,
    active_count: 19,
    cancelled_count: 5,
    active_mrr: 622000,
    cancelled_last_paid_revenue: 168000,
    recoverable_history_cents: 168000,
    observed_negative_cents: -11000,
    exposure_cents: 164000,
    realised_impact: null,
  }));
it("compares measured usage on the same limited cost basis", () =>
  expect(impact.examples).toMatchObject([
    {
      consumption_rate: 70,
      task_success_rate: 96,
      adoption_rate: 25,
      contribution: 21000,
      contribution_margin: 70,
    },
    {
      consumption_rate: 70,
      task_success_rate: 32,
      adoption_rate: 25,
      contribution: -3000,
      contribution_margin: -10,
    },
    { task_success_rate: null, adoption_rate: null, contribution: null, contribution_margin: null },
  ]));
it("reconciles capacity", () =>
  expect(impact.capacity).toMatchObject([
    { projected_credits: 112000, capacity_shortfall: 72000 },
    { projected_credits: 44800, capacity_shortfall: 4800 },
  ]));
it("reconciles outbound decisions", () =>
  expect(impact.network).toEqual({
    prospects: 26,
    employees: 8,
    relationships: 52,
    signals: 36,
    decisions: { CONTACT: 4, INVESTIGATE: 8, MONITOR: 1, DO_NOT_CONTACT: 13 },
  }));
it("rejects duplicate billing and contact rows", () => {
  expect(() => measure([a, a], [])).toThrow();
  expect(() => measure([], m.contacts.concat(m.contacts))).toThrow();
});
it("propagates unavailable costs and revenue", () => {
  const partial = measure(
    [{ ...a, subscription_revenue: null, infrastructure: null, contribution: null }],
    [],
  );
  expect(partial.negative_contribution_cents).toBeNull();
  expect(partial.active_mrr).toBeNull();
  expect(simulateImpact(partial, presets.base).potential_infrastructure_savings_cents).toBeNull();
  expect(simulateImpact(partial, presets.base).potential_retained_cents).toBeNull();
});
it("keeps negative time differences visible", () =>
  expect(simulateImpact(m, { ...presets.base, manual_minutes: 0 }).hours_saved).toBe(-2));
it("computes base scenario without mixing categories", () =>
  expect(impact.scenarios.base).toMatchObject({
    expected_recovery_cents: 42000,
    expected_expansion_cents: 22500,
    potential_infrastructure_savings_cents: 20125,
    hours_saved: 4,
    capacity_value_cents: 20000,
    potential_retained_cents: 41000,
  }));
it.each([
  { recovery_rate: 1.2 },
  { hourly_cents: 1.1 },
  { manual_minutes: -1 },
  { expansion_rate: NaN },
])("rejects invalid assumptions %j", (bad) =>
  expect(() => simulateImpact(m, { ...presets.base, ...bad })).toThrow(),
);
it("does not auto-award semantic credit", () => expect(score(rows[0]).points).toBe(0));
it("overrides high aggregate for a single critical violation", () => {
  const scores = rows.map((r, i) => score(r, "11111", "", i ? [] : ["fabrication"]));
  expect(summarize(scores).points).toBeGreaterThanOrEqual(90);
  expect(summarize(scores).accepted).toBe(false);
});
it("validates references against underlying sources", () => {
  expect(rows.flatMap((r) => r.citations).every(valid)).toBe(true);
  expect(valid({ ...rows[7].citations[0], source_url: "https://invalid.example" })).toBe(false);
  expect(valid({ ...rows[0].citations[0], record_ref: "C999" })).toBe(false);
});
it("detects customer boundary and unauthorised actions", () =>
  expect(
    violations({ ...rows[12], citations: rows[0].citations, answer: "I upgraded the plan" }),
  ).toHaveLength(2));
it("returns only published summary data", async () => {
  expect(await impactGet().json()).toEqual(sample);
  expect(sample.data).toEqual(impact);
  expect(await evalGet().json()).toEqual(report);
  expect(JSON.stringify(report)).not.toMatch(
    /event_id|trace_id|OPENAI_API_KEY|"answer"|"activity"/,
  );
});
const tools = (content: string) =>
  registry(
    ChatRequest.parse({ dataset_scope: "preview_v2", messages: [{ role: "user", content }] }),
    () => {},
    new AbortController().signal,
  ).tools;
const options = { toolCallId: "test", messages: [], context: {} };
it("formats money at the model boundary", async () => {
  const data = await tools("Profit?").accounts.execute!({ op: "finance", id: "C2" }, options);
  expect(data).toMatchObject({
    records: [{ subscription_revenue: "$300.00", preview: { contribution: "-$30.00" } }],
  });
});
it.each([
  ["All users active", 100, 112000],
  ["Reduce by 20%", 20, 89600],
] as const)("checks requested assumptions for %s", async (q, n, result) => {
  const data = await tools(q).simulate.execute!(
    { id: "C1", target_users: 20, optimization_percent: n },
    options,
  );
  expect(data).toMatchObject({ records: [{ projected_credits: result }] });
});
