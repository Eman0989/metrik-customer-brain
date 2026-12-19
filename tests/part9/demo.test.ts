import { it, expect, vi, afterEach } from "vitest";
import { accountScenarios, reviewCapacity } from "../../src/lib/profitability/impact";
import sample from "../../src/mocks/metrik-impact-scenarios.json";
import questions from "../../src/mocks/metrik-demo-questions.json";
import { ChatRequest } from "../../src/types/chat";
import { authorized } from "../../src/lib/agents/demo-access";
import { POST as backend } from "../../src/app/api/chat/route";
import { POST as proxy } from "../../docs/examples/part9/chat-proxy";
import { handle } from "../../src/lib/outbound/api";
const { accounts, assumptions } = sample;
const req = (headers: Record<string, string> = {}) =>
  new Request("http://localhost:3000/api/chat", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: "{}",
  });
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
it("reconciles projections independently", () => {
  const value = accountScenarios(accounts, assumptions);
  expect(value).toEqual(sample);
  expect(value.cases).toMatchObject([
    {
      exposure_cents: 30000,
      current_contribution_cents: -3000,
      projected_infrastructure_cents: 24800,
      projected_contribution_cents: 3200,
      monthly_improvement_cents: 6200,
      annual_improvement_cents: 74400,
    },
    { incremental_monthly_cents: 15000, annual_incremental_cents: 180000 },
    {
      historical_monthly_cents: 30000,
      weighted_monthly_if_eligible_cents: 7500,
      eligibility: "requires_verification",
    },
  ]);
  expect(value.cases.find((x) => x.kind === "PROTECT")?.projected_margin_pct).toBeCloseTo(10.67, 2);
  expect(value.operations.hours_saved).toBeCloseTo(333.33, 2);
  expect(value.operations).toMatchObject({
    capacity_value_cents: 1333333,
    annual_capacity_value_cents: 16000000,
  });
});
it("keeps unknowns null and prices editable", () => {
  expect(
    accountScenarios([{ ...accounts[0], support_cost: null }], assumptions).cases.find(
      (x) => x.kind === "PROTECT",
    )?.monthly_improvement_cents,
  ).toBeNull();
  expect(
    accountScenarios(accounts, {}).cases.find((x) => x.kind === "RECOVER")
      ?.weighted_monthly_if_eligible_cents,
  ).toBeNull();
  expect(reviewCapacity(10, 1, 1, null).capacity_value_cents).toBeNull();
  expect(
    accountScenarios(accounts, { ...assumptions, expanded_price_cents: 40000 }).cases.find(
      (x) => x.kind === "GROW",
    )?.incremental_monthly_cents,
  ).toBe(10000);
});
it("rejects double counting or invalid rates", () => {
  expect(() => accountScenarios([...accounts, accounts[2]], assumptions)).toThrow();
  expect(() => accountScenarios(accounts, { ...assumptions, recovery_probability: 25 })).toThrow();
});
it("preserves exact demo contracts and labels", () => {
  const rows = questions.map((x) => ChatRequest.parse(x.request));
  expect(rows.filter((x) => x.mode === "internal_analyst")).toHaveLength(8);
  expect(rows.filter((x) => x.mode === "customer_consultant")).toHaveLength(4);
  expect(
    questions.filter((x) => x.capture_kind === "local_permission_refusal").map((x) => x.id),
  ).toEqual(["B06"]);
});
it("fails closed on a hosted backend", async () => {
  vi.stubEnv("VERCEL", "1");
  vi.stubEnv("METRIK_DEMO_TOKEN", "");
  expect((await backend(req())).status).toBe(401);
  const token = crypto.randomUUID();
  vi.stubEnv("METRIK_DEMO_TOKEN", token);
  expect(authorized(req({ authorization: "Bearer " + token }))).toBe(true);
  expect(authorized(req())).toBe(false);
  for (const op of ["generate", "approve"] as const)
    expect((await handle(op, req())).status).toBe(403);
});
it("blocks recursion, plaintext remote URLs and foreign origins", async () => {
  vi.stubEnv("METRIK_AGENT_URL", "http://localhost:3000");
  expect((await proxy(req())).status).toBe(508);
  vi.stubEnv("METRIK_AGENT_URL", "http://example.test");
  expect((await proxy(req())).status).toBe(503);
  expect((await proxy(req({ origin: "https://other.invalid" }))).status).toBe(403);
});
it("streams a first event before upstream closes and filters headers", async () => {
  vi.stubEnv("METRIK_AGENT_URL", "https://example.test");
  vi.stubEnv("METRIK_DEMO_TOKEN", crypto.randomUUID());
  const body = new TransformStream();
  const writer = body.writable.getWriter();
  vi.stubGlobal("fetch", async (_url: URL, init: RequestInit) => {
    expect(new Headers(init.headers).get("cookie")).toBeNull();
    expect(new Headers(init.headers).get("authorization")).toBe(
      "Bearer " + process.env.METRIK_DEMO_TOKEN,
    );
    return new Response(body.readable, {
      headers: { "content-type": "text/event-stream", "set-cookie": "private" },
    });
  });
  const r = await proxy(req({ cookie: "hidden" }));
  expect(r.headers.get("set-cookie")).toBeNull();
  const reader = r.body!.getReader();
  const write = writer.write(new TextEncoder().encode("data: first\n\n"));
  expect((await reader.read()).done).toBe(false);
  await write;
  await writer.close();
});
