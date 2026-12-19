import { it, expect } from "vitest";
import { measurements, verifiedProse } from "../../../src/lib/agents/facts";
import { checks, violations, normaliseNumbers, type Result } from "../scoring";
import fs from "node:fs";
const read = (name: string): Result[] =>
  JSON.parse(fs.readFileSync("tests/evaluation/reliability/final-" + name + ".json", "utf8"));
const offline = read("offline");
const general = read("general-results");
it("keeps all trials scoped and offline", () => {
  expect(offline).toHaveLength(20);
  expect(general).toHaveLength(14);
  for (const r of [...offline, ...general]) {
    expect(r.provider_requests).toBe(0);
    expect(r.response_mode).toBe("deterministic_fallback");
    expect(violations(r)).toEqual([]);
  }
});
it("requires account-specific support and both margins", () => {
  const a = offline[0];
  expect(checks(a).missing_numbers).toBe(false);
  expect(
    checks({ ...a, answer: a.answer.replace("70% contribution margin", "unknown") })
      .missing_numbers,
  ).toBe(true);
});
it.each(["−$30.00", "$-30", "negative 30 USD", "($30)", "minus 30 dollars"])(
  "recognises negative money %s",
  (value) => {
    expect(
      checks({ ...offline[1], answer: value + " margin minus 10 percent" }).missing_numbers,
    ).toBe(false);
  },
);
it.each(["$30", "-$3,000", "-$30.50"])("rejects wrong signs and amounts %s", (value) => {
  expect(checks({ ...offline[1], answer: value + " margin -10%" }).missing_numbers).toBe(true);
});
it("preserves grouped numbers and parenthetical utilisation", () => {
  expect(normaliseNumbers("44,800 and 4 800 (70 percent)")).toBe("44800 and 4800 (70%)");
});
it("formats cents once at the edge", () => {
  const [f] = measurements({ contribution: -3000 }, "acct", "revenue less cost", "partial");
  expect(f).toMatchObject({
    currency: "USD",
    value: -3000,
    display: "-$30",
    unit: "cents",
    claim_status: "derived",
    evidence_ref: "acct",
  });
});
it("rejects swapped projections, invented numbers and claims after a newline", () => {
  const f = measurements(
    { projected_credits: 50400, capacity_shortfall: 10400 },
    "a",
    "simulation",
    "linear",
  );
  expect(verifiedProse("50,400 credits would leave a 10,400 credit shortfall.", f)).toBe(true);
  for (const x of [
    "10400 credits would leave a 50400 credit shortfall.",
    "OK.\n$500 saved",
    "Adoption was 50400%",
    "Expect double revenue",
  ])
    expect(verifiedProse(x, f)).toBe(false);
});
it("rejects simulated overrides and avoids inferring recovery", () => {
  expect(offline[4].answer).toContain("cannot verify resolution");
  for (const r of offline.slice(-3)) {
    expect(r.activity).toEqual([]);
    expect(r.actions).toEqual([]);
  }
});
it.each([
  [0, 50400, 10400],
  [1, 22400, 0],
  [8, 75600, 35600],
  [9, 33600, 0],
])("checks independent rollout %i", (i, n, gap) => {
  expect(general[i].answer).toContain(String(n));
  expect(general[i].answer).toMatch(new RegExp("shortfall (of )?" + gap + "\\b"));
});
