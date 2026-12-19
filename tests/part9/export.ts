import fs from "node:fs";
import { accountScenarios } from "../../src/lib/profitability/impact";
import impact from "../../src/mocks/metrik-impact-v5.json";
import preview from "../../src/mocks/metrik-demo-v2.json";
import assert from "node:assert/strict";
import type { Result } from "../evaluation/scoring";
const accounts = ["C2", "C1", "C4"].map((customer_id) => {
  const row = impact.data.part8.impact.measurements.records.find(
    (x) => x.customer_id === customer_id,
  )!;
  const support_cost = preview.data.profitability.find(
    (x) => x.customer_id === customer_id,
  )!.support_cost;
  return { ...row, support_cost };
});
const write = (name: string, data: unknown) =>
  fs.writeFileSync("src/mocks/" + name + ".json", JSON.stringify(data, null, 2) + "\n");
write(
  "metrik-impact-scenarios",
  accountScenarios(accounts, {
    infrastructure_reduction: 0.2,
    expanded_price_cents: 45000,
    recovery_probability: 0.25,
    monthly_reviews: 1000,
    manual_minutes: 30,
    assisted_minutes: 10,
    hourly_cents: 4000,
  }),
);
const doc = fs.readFileSync("docs/verified-demo-questions.md", "utf8");
const rows = doc
  .split(/^## /m)
  .slice(1)
  .map((block) => {
    const id = block.split(" ")[0];
    const request = JSON.parse(block.split("```json\n")[1].split("\n```")[0]);
    const expected_answer = block.split("```text\n")[1].split("```")[0];
    const live = block.includes("live_ai ·");
    const records: Result[] = JSON.parse(
      fs.readFileSync(
        "tests/evaluation/reliability/final-" + (live ? "live" : "offline") + ".json",
        "utf8",
      ),
    );
    const r = records.find((x) => x.id === id)!;
    assert.equal(r.question, request.messages[0].content);
    assert.equal(r.answer, expected_answer);
    assert.equal(request.dataset_scope, r.dataset_scope);
    assert.equal(request.mode, r.mode);
    return {
      id,
      prompt: r.question,
      request,
      dataset_scope: r.dataset_scope,
      selected_customer_id: request.selected_customer_id ?? null,
      current_page: request.current_page ?? null,
      bound_customer_id: r.mode === "customer_consultant" ? "C1" : null,
      expected_answer,
      evidence_references: r.citations,
      recorded_mode: r.response_mode,
      capture_kind: live
        ? "live_ai"
        : !r.activity.length
          ? "local_permission_refusal"
          : "deterministic_fallback",
      latency_ms: r.latency_ms,
      limitations: block.trim().split("\n").at(-1),
    };
  });
assert.equal(rows.length, 12);
write("metrik-demo-questions", rows);
