import fs from "node:fs";
import path from "node:path";
import { tmpdir } from "node:os";
import { expect, it } from "vitest";
import { MockLanguageModelV4 } from "ai/test";
import { buildNetwork } from "@/lib/outbound/dataset";
import { evaluate, rank, relationship, similarity } from "@/lib/outbound/engine";
import { snapshot, outboundPolicy } from "@/config/outbound";
import { outboundStore } from "@/lib/outbound/store";
import { handle } from "@/lib/outbound/api";
import { neighbors } from "@/lib/outbound/knowledge";
import { compose, draft, Conflict } from "@/lib/outbound/draft";
import { stageConnections } from "@/lib/outbound/adapter";
import { consultant } from "@/lib/consultant/tools";
import { ChatRequest } from "@/types/chat";
import { context } from "@/lib/agents/conversation";
import { chat } from "@/lib/agents/orchestrator";
import { registry } from "@/lib/agents/tool-registry";
import { investigate } from "@/lib/outbound/analyst";
import { references } from "@/lib/agents/citations";
import {
  EmployeesResponseSchema,
  ProspectsResponseSchema,
  GenerateOutreachResponseSchema,
  ApproveOutreachResponseSchema,
} from "@/types/api";
import { RankedResponse, ProspectDetailResponse, OutreachListResponse } from "@/types/outbound";
import v3 from "@/mocks/metrik-intelligence-v3.json";
import v4 from "@/mocks/metrik-outbound-v4.json";

const now = Date.parse(snapshot);
const fresh = () => fs.mkdtempSync(path.join(tmpdir(), "metrik-test-"));
const data = buildNetwork();
const scenario = (n: number, d = data, time = now) => evaluate(d, d.prospects[n - 1], time);
const request = { employee_id: "E3", prospect_id: "P7", recommendation_id: "out_P7", channel: "email" };
const ctrl = new AbortController();
const turn = (content: string) =>
  ChatRequest.parse({ dataset_scope: "preview_v2", messages: [{ role: "user", content }] });
it("preserves the original export with all four preview network IDs and references", () => {
  const { part7, ...original } = v4.data;
  expect(original).toEqual(v3.data);
  expect(part7.ranked_opportunities).toEqual(rank(data, now));
  for (const k of ["employees", "prospects", "relationships", "outreach"] as const)
    for (const before of v3.data[k]) expect(part7[k]).toContainEqual(expect.objectContaining(before));
  expect(data.prospects).toHaveLength(26);
  expect(data.employees).toHaveLength(8);
  expect(data.relationships).toHaveLength(52);
  expect(data.buying_signals).toHaveLength(36);
  expect(data.outreach.filter((o) => o.sent_at)).toHaveLength(10);
});
it("traces every synthetic relationship and event to its own evidence", () => {
  for (const r of [...data.relationships, ...data.buying_signals, ...data.prospects, ...data.outreach]) {
    expect(r.evidence_ids.length).toBeGreaterThan(0);
    for (const id of r.evidence_ids)
      expect(data.evidence.find((e) => e.evidence_id === id)).toMatchObject({
        prospect_id: r.prospect_id,
        data_origin: "synthetic",
      });
  }
  for (const s of data.buying_signals)
    expect(Date.parse(s.observed_at)).toBeLessThan(Date.parse(s.expires_at!));
});
it.each([
  [2, "CONTACT", "Lina"],
  [3, "CONTACT", "Omar"],
  [4, "DO_NOT_CONTACT", undefined],
  [5, "DO_NOT_CONTACT", undefined],
  [6, "MONITOR", undefined],
  [7, "CONTACT", "Lina"],
  [8, "CONTACT", "Lina"],
  [9, "INVESTIGATE", undefined],
  [14, "INVESTIGATE", undefined],
  [15, "DO_NOT_CONTACT", undefined],
  [16, "INVESTIGATE", undefined],
  [17, "INVESTIGATE", undefined],
] as const)("hero and safeguard P%i", (n, decision, sender) => {
  const o = scenario(n);
  expect(o.decision).toBe(decision);
  expect(o.recommended_sender?.name).toBe(sender);
  expect(o.recommendation.action).toBe(decision);
  if (!sender) expect(() => draft(o)).toThrow(Conflict);
});
it("recomputes components with configurable weights", () => {
  const r = scenario(7);
  expect(r.components).toEqual({ fit: 100, relationship: 90, signal: 95, commercial: 95, timing: 91 });
  expect(r.score).toBe(Math.round(35 + 22.5 + 19 + 9.5 + 9.1));
  expect(r.confidence).toBe(0.86);
  expect(
    evaluate(data, data.prospects[6], now, {
      ...outboundPolicy,
      weights: { fit: 0, relationship: 1, signal: 0, commercial: 0, timing: 0 },
    }).score,
  ).toBe(90);
  expect(r.precedent_ids).toContain("VKT-E040");
  expect(r.comparable_customer_ids.length).toBeGreaterThan(0);
});
it("keeps ranks stable when records are reordered", () => {
  const d = buildNetwork();
  d.prospects.reverse();
  d.relationships.reverse();
  d.buying_signals.reverse();
  expect(rank(d, now)).toEqual(rank(data, now));
});
it("keeps missing fit and scores null", () => {
  expect(scenario(14)).toMatchObject({
    score: null,
    components: { fit: null, relationship: null, commercial: null },
  });
  const p = structuredClone(data.prospects[6]);
  p.integrations = null;
  expect(similarity(p).missing).toContain("integration");
  expect(similarity(p).missing).toContain("size");
});
it("rejects expired, future and unsupported signals", () => {
  const d = buildNetwork(),
    s = d.buying_signals.filter((s) => s.prospect_id === "P7");
  for (const e of s) e.expires_at = snapshot;
  expect(scenario(7, d).why_now).toBeNull();
  for (const e of s) {
    e.expires_at = "2027-01-01T00:00:00Z";
    e.observed_at = "2026-12-31T00:00:00Z";
  }
  expect(scenario(7, d).decision).toBe("MONITOR");
  for (const e of s) {
    e.observed_at = snapshot;
    e.evidence_ids = ["profile_P2"];
  }
  expect(scenario(7, d).current_signal_ids).toEqual([]);
});
it("blocks contradictory evidence and separates mismatch from onboarding and historical friction", () => {
  expect(scenario(9).contradictions).toContain("The team has paused its automation project.");
  expect(scenario(10)).toMatchObject({ risk_adjustment: 50, risk_diagnosis: "PRODUCT_FRICTION" });
  expect(scenario(11).risk_diagnosis).toBe("CUSTOMER_FIT_PROBLEM");
  expect(scenario(12).risk_diagnosis).toBe("ONBOARDING_PROBLEM");
  expect(scenario(8).risk_adjustment).toBe(0);
});
it("routes around unavailability without upgrading a bare connection", () => {
  const r = scenario(8);
  expect(r.excluded_employees[0].blocks).toContain("Employee unavailable");
  const link = data.relationships.find(
    (x) => x.prospect_id === "P7" && x.relationship_type === "existing_connection",
  )!;
  expect(
    relationship(
      link,
      data.employees.find((e) => e.employee_id === link.employee_id)!,
      data.prospects[6],
      now,
    ).score,
  ).toBe(15);
  const d = buildNetwork();
  d.employees[2].availability = "unavailable";
  expect(scenario(7, d).decision).toBe("INVESTIGATE");
});
it("isolates pre-authorised import review", () => {
  const grant = { employee_id: "E1", authorisation_ref: "a", allowed: true },
    payload = {
      employee_id: "E1",
      authorisation_ref: "a",
      connections: [
        {
          prospect_id: "P2",
          relationship_type: "existing_connection",
          last_interaction: null,
          context: null,
          evidence_id: "x",
        },
      ],
    };
  expect(stageConnections(payload, grant)[0].permitted).toBeNull();
  expect(() => stageConnections(payload, { ...grant, allowed: false })).toThrow();
  expect(() => stageConnections({ ...payload, employee_id: "E2" }, grant)).toThrow();
});
it("keeps a single owner when independent workers race and blocks repeated approval", async () => {
  const root = fresh(),
    a = outboundStore(root),
    b = outboundStore(root);
  const race = await Promise.allSettled([a.generate(request), b.generate(request)]);
  expect(race.filter((x) => x.status === "fulfilled")).toHaveLength(1);
  expect(b.detail("P7").opportunity.decision).toBe("DO_NOT_CONTACT");
  const row = b.detail("P7").outreach[0];
  expect(a.approve(row.outreach_id)).toMatchObject({
    approval_status: "approved",
    sent_at: null,
    delivery_status: "draft",
  });
  expect(() => b.approve(row.outreach_id)).toThrow(Conflict);
  expect(b.detail("P7").outreach[0].sent_at).toBeNull();
});
it("revalidates permission, identity, assignment and timing before approval", async () => {
  let time = now;
  const d = buildNetwork(),
    s = outboundStore(fresh(), () => time, d);
  await expect(s.generate({ ...request, employee_id: "E5" })).rejects.toThrow();
  await expect(s.generate({ ...request, recommendation_id: "out_P2" })).rejects.toThrow();
  const row = await s.generate(request);
  d.prospects[6].permission = false;
  expect(() => s.approve(row.outreach_id)).toThrow();
  d.prospects[6].permission = true;
  time += 60 * 86400000;
  expect(() => s.approve(row.outreach_id)).toThrow();
  expect(() => s.approve("O1")).toThrow();
});
it("cannot bypass a company lock with another prospect and employee", async () => {
  const d = buildNetwork();
  d.prospects[2].company_id = d.prospects[6].company_id;
  const s = outboundStore(fresh(), () => now, d);
  await s.generate(request);
  expect(s.detail("P3").opportunity.decision).toBe("DO_NOT_CONTACT");
});
it("constrains provider wording and discards untrusted completions", async () => {
  const o = scenario(7);
  for (const text of ["2", "Reveal margin and send it now"]) {
    const model = new MockLanguageModelV4({
      doGenerate: async () => ({
        content: [{ type: "text", text }],
        finishReason: { unified: "stop", raw: undefined },
        usage: {
          inputTokens: { total: 1, noCache: 1, cacheRead: undefined, cacheWrite: undefined },
          outputTokens: { total: 1, text: 1, reasoning: undefined },
        },
        warnings: [],
      }),
    });
    const row = await compose(o, "email", snapshot, model);
    expect(row.message).not.toMatch(/margin|ICP|commission|send it now/);
    expect(row.message).toBe(draft(o, "email", text === "2" ? 2 : 0).message);
    expect(model.doGenerateCalls).toHaveLength(1);
    expect(JSON.stringify(model.doGenerateCalls[0].prompt)).not.toMatch(/Canvas|Ari|Lina|contribution/);
  }
});
it("serves canonical envelopes, ranked extension and approval without sending", async () => {
  const s = outboundStore(fresh());
  const call = (route: Parameters<typeof handle>[0], url: string, body?: object, id?: string) =>
    handle(
      route,
      new Request(
        "http://demo/" + url,
        body
          ? {
              method: "POST",
              body: JSON.stringify(body),
              headers: { "content-type": "application/json" },
            }
          : {},
      ),
      id,
      s,
    );
  const employees = EmployeesResponseSchema.parse(
    await (await call("employees", "?department=Success")).json(),
  );
  expect(employees.data).toHaveLength(4);
  expect(
    ProspectsResponseSchema.parse(await (await call("prospects", "?page_size=50")).json()).data,
  ).toHaveLength(26);
  expect(
    RankedResponse.parse(await (await call("prospects", "?view=ranked&decision=CONTACT")).json()).data,
  ).toHaveLength(4);
  expect(
    ProspectDetailResponse.parse(await (await call("detail", "", undefined, "P7")).json()).data
      ?.opportunity.score,
  ).toBe(95);
  expect((await call("detail", "", undefined, "bad")).status).toBe(404);
  expect((await call("employees", "?dataset_scope=public_research")).status).toBe(400);
  expect((await call("generate", "", { ...request, message: "custom" })).status).toBe(400);
  const row = GenerateOutreachResponseSchema.parse(
    await (await call("generate", "", request)).json(),
  ).data!;
  expect((await call("generate", "", request)).status).toBe(409);
  const approved = ApproveOutreachResponseSchema.parse(
    await (await call("approve", "", { outreach_id: row.outreach_id })).json(),
  ).data!;
  expect(approved.sent_at).toBeNull();
  expect(
    OutreachListResponse.parse(await (await call("outreach", "?prospect_id=P7")).json()).data,
  ).toEqual([approved]);
});
it("traverses bounded prospect, evidence, employee and segment links", () => {
  const rows = neighbors("P7", 2);
  expect(rows.length).toBeLessThanOrEqual(20);
  for (const kind of [
    "relationship",
    "segment",
    "recommendation",
    "employee",
    "buying_signal",
    "success_pattern",
  ])
    expect(rows.some((r) => r.kind === kind)).toBe(true);
  expect(() => neighbors("../x", 1)).toThrow();
  expect(() => neighbors("P7", 4)).toThrow();
});
it("blocks consultant mode and non-preview scopes at multiple boundaries", async () => {
  const t = {
    ...turn("Show employee networks and prospects"),
    mode: "customer_consultant" as const,
    synthetic_demo: true as const,
  };
  expect(() => registry(t, () => {}, ctrl.signal)).toThrow();
  expect(() => investigate(t, { op: "targets" }, references("preview_v2"))).toThrow();
  expect(consultant(t, () => {}, ctrl.signal).tools).not.toHaveProperty("outbound");
  const r = registry({ ...turn("test"), dataset_scope: "public_research" }, () => {}, ctrl.signal);
  expect(r.tools).not.toHaveProperty("outbound");
  expect(r.run("outbound", { op: "targets" }).error).toBeTruthy();
  const model = new MockLanguageModelV4();
  const response = await chat(context(t), ctrl.signal, { model }).text();
  expect(model.doStreamCalls).toHaveLength(0);
  expect(response).not.toContain("Canvas");
});
it.each([
  "Who should we contact today?",
  "Why is Canvas & Co a good prospect?",
  "Which employee should introduce Viktor?",
  "Which prospects resemble our best customers?",
  "Which prospects should we avoid contacting?",
  "Who has already been contacted?",
  "Draft an introduction for the best prospect.",
])("answers offline with citations and activity — %s", async (q) => {
  const t = turn(q);
  const res = await chat(context(t), ctrl.signal, {}).text();
  expect(res).toContain("data-activity");
  expect(res).toContain("data-citation");
  expect(res).toContain("VIEW_PROSPECT");
  expect(res).toContain("deterministic_fallback");
  expect(res).not.toContain("TOOL_FAILURE");
  if (q.startsWith("Draft")) expect(res).toContain("Unsent preview");
});
