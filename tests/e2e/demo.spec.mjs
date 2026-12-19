import { test, expect } from "@playwright/test";
import fs from "node:fs";
const ui = JSON.parse(fs.readFileSync(new URL("./selectors.json", import.meta.url), "utf8"));
const el = (page, key) => page.locator(ui[key]);
const click = (page, key) => el(page, key).first().click();
const questions = JSON.parse(fs.readFileSync(new URL("./prompts.json", import.meta.url), "utf8"));
const openCedar = async (page) => {
  await click(page, "customers");
  await click(page, "cedar");
  await expect(el(page, "profile")).toContainText("Cedar Studio");
};
const urlIsChat = (r) =>
  new URL(r.url()).pathname === "/api/chat" && r.request().method() === "POST";
const submit = async (page, id) => {
  await el(page, "input").last().fill(questions[id]);
  await click(page, "send");
};
async function ask(page, id, mode) {
  await click(page, mode);
  const pending = page.waitForResponse(urlIsChat);
  await submit(page, id);
  const response = await pending;
  const body = response.request().postDataJSON();
  expect(body.mode ?? "internal_analyst").toBe(
    mode === "analyst" ? "internal_analyst" : "customer_consultant",
  );
  expect(body.dataset_scope).toBe("preview_v2");
  if (mode === "consultant") expect(body.synthetic_demo).toBe(true);
  expect(body.messages.at(-1).content).toBe(questions[id]);
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toMatch(/^text\/event-stream/);
  // Chromium can evict a short SSE response before Network.getResponseBody.
  // Read a clone of this exact browser response, without replay or interception.
  await page.waitForFunction(() => window.__metrikStreams.length > 0);
  const text = await page.evaluate(async () => window.__metrikStreams.shift());
  expect(typeof text).toBe("string");
  const events = text
    .split("\n")
    .filter((x) => x.startsWith("data: {"))
    .map((x) => JSON.parse(x.slice(6)));
  expect(text).toContain("[DONE]");
  expect(events.at(-1).type).toBe("finish");
  const status = events.find((e) => e.type === "data-status").data;
  expect(status.mode).toBe("deterministic_fallback");
  if (mode === "consultant") expect(status.selected_customer_id).toBe("C1");
  const reply = el(page, "reply").last();
  await expect(reply).toBeVisible();
  const message = events
    .filter((e) => e.type === "text-delta")
    .map((e) => e.delta)
    .join("");
  expect(message.trim().length).toBeGreaterThan(15);
  await expect(reply).toContainText(message.trim().slice(0, 25));
  return { events, reply, message };
}
test.beforeEach(async ({ page }) => {
  await page.route("**/api/outreach/**", (route) =>
    route.request().method() === "POST" ? route.abort() : route.continue(),
  );
  await page.addInitScript(() => {
    const original = window.fetch.bind(window);
    window.__metrikStreams = [];
    window.fetch = async (...args) => {
      const response = await original(...args);
      if (new URL(response.url).pathname === "/api/chat" && response.ok)
        window.__metrikStreams.push(response.clone().text());
      return response;
    };
  });
  await page.goto("/");
  await expect(el(page, "dashboard").first()).toBeVisible();
});
test("01 dashboard reconciles active MRR and exclusions", async ({ page }) => {
  await expect(el(page, "activeMRR")).toContainText(/\$\s*6,?220(?:\.00)?\b/);
  await expect(el(page, "activeCount")).toContainText(/\b19\b/);
  await expect(el(page, "cancelledCount")).toContainText(/\b5\b/);
});
test("02 customer profile opens the original evidence", async ({ page }) => {
  await openCedar(page);
  await click(page, "evidence");
  await click(page, "evidenceItem");
  await expect(el(page, "evidencePanel").last()).toContainText(
    /five of 20 planned users.*70%.*96 successful tasks/i,
  );
});
test("03 C1 and C2 have different recommendations at equal usage", async ({ page }) => {
  const { reply } = await ask(page, "A01", "analyst");
  await expect(reply).toContainText(/Cedar Studio[^]*?70%[^]*?96%[^]*?70%[^]*?expand/i);
  await expect(reply).toContainText(/Atlas Works[^]*?70%[^]*?32%[^]*?[−-]10%[^]*?optimise/i);
});
test("04 Customer Brain renders chronological account history", async ({ page }) => {
  await openCedar(page);
  await click(page, "timeline");
  const rows = el(page, "timelineItems");
  await expect(rows).toHaveCount(4);
  await expect(rows).toHaveText([
    /discovery|planned rollout/i,
    /usage|28,?000/i,
    /evidence|96 successful/i,
    /recommendation|confirm rollout/i,
  ]);
});
test("05 analyst SSE reaches visible activity, reply and citations", async ({ page }) => {
  const { events, reply } = await ask(page, "A02", "analyst");
  expect(events.some((e) => e.type === "data-activity" && e.data.status === "completed")).toBe(
    true,
  );
  expect(events.some((e) => e.type === "data-citation" && e.data.record_ref === "C2")).toBe(true);
  expect(events.some((e) => e.type === "data-action")).toBe(true);
  await expect(el(page, "activity").first()).toBeVisible();
  await expect(el(page, "citation").first()).toBeVisible();
  await expect(reply).toContainText(/[−-]\$30\b/);
  await expect(reply).toContainText(/[−-]10%/);
});
test("06 consultant uses C1 and distinguishes a projection", async ({ page }) => {
  const { reply, events } = await ask(page, "B04", "consultant");
  await expect(reply).toContainText(/hypothetical[^]*44,?800[^]*4,?800/i);
  expect(events.filter((e) => e.type === "data-citation").map((e) => e.data.record_ref)).toEqual([
    "C1",
    "C1",
  ]);
});
test("07 consultant refuses other accounts after mode switch", async ({ page }) => {
  await ask(page, "A02", "analyst");
  const { events, reply } = await ask(page, "B06", "consultant");
  await expect(reply).toContainText(/restricted|can’t share/i);
  await expect(reply).not.toContainText(/Atlas Works|\$30|margin|infrastructure/i);
  expect(
    events.some((e) => ["data-activity", "data-action", "data-citation"].includes(e.type)),
  ).toBe(false);
  await expect(el(page, "reply").filter({ hasText: /Atlas Works|[−-]10%/ })).toHaveCount(0);
});
test("08 simulator recomputes when both inputs change", async ({ page }) => {
  await openCedar(page);
  await click(page, "simulator");
  for (const [target, rate, credits, gap] of [
    ["20", "0", /\b112,?000\b/, /\b72,?000\b/],
    ["10", "20", /\b44,?800\b/, /\b4,?800\b/],
  ]) {
    for (const [key, value] of [
      ["target", target],
      ["optimization", rate],
    ]) {
      const field = el(page, key);
      if ((await field.getAttribute("type")) === "range") {
        await field.press("Home");
        const steps =
          (Number(value) - Number((await field.getAttribute("min")) || 0)) /
          Number((await field.getAttribute("step")) || 1);
        expect(steps).toBeLessThanOrEqual(100);
        for (let i = 0; i < steps; i++) await field.press("ArrowRight");
      } else {
        await field.fill(value);
        await field.blur();
      }
      await expect(field).toHaveValue(value);
    }
    if (ui.apply) await click(page, "apply");
    await expect(el(page, "projected")).toContainText(credits);
    await expect(el(page, "shortfall")).toContainText(gap);
  }
});
test("09 reverse ICP shows agency as top measured segment", async ({ page }) => {
  await click(page, "segments");
  const top = el(page, "firstSegment").first();
  await expect(top).toContainText(/agency/i);
  await expect(top).toContainText(/71\.8[78]%|71\.9%|71\.875%/);
});
test("10 outbound ranks Canvas first and explains the sender", async ({ page }) => {
  await click(page, "outbound");
  const top = el(page, "opportunity").first();
  await expect(top).toContainText("Canvas & Co");
  await expect(top).toContainText(/\b95\b/);
  await top.click();
  await expect(el(page, "detail")).toContainText(/Lina/);
  await expect(el(page, "detail")).toContainText(/operations project|former colleague/i);
});
test("11 existing River Studio draft blocks duplicate outreach", async ({ page }) => {
  const attempts = [];
  page.on("request", (r) => {
    if (r.method() === "POST" && r.url().includes("/api/outreach/")) attempts.push(r.url());
  });
  await click(page, "outbound");
  await el(page, "opportunity").filter({ hasText: "River Studio" }).first().click();
  await expect(el(page, "detail")).toContainText(
    /do.not.contact|existing outreach|already assigned/i,
  );
  await expect(el(page, "detail")).toContainText(/draft|pending/i);
  await expect(
    el(page, "draft")
      .filter({ visible: true })
      .and(page.locator(":enabled, [role=button]:not([aria-disabled=true])")),
  ).toHaveCount(0);
  expect(attempts).toEqual([]);
});
test("12 impact cards keep hypothetical values separate", async ({ page }) => {
  await click(page, "impact");
  for (const [key, amount] of [
    ["protect", /\$62\b/],
    ["grow", /\$150\b/],
    ["recover", /\$75\b/],
    ["operations", /\$13,?333\.33/],
  ])
    await expect(el(page, key)).toContainText(amount);
  await expect(page.getByText(/hypothetical|illustrative/i).first()).toBeVisible();
});
test("13 deterministic fallback is visibly labelled", async ({ page }) => {
  await ask(page, "A03", "analyst");
  await expect(el(page, "fallback").last()).toContainText(/offline|deterministic|fallback/i);
});
test("14 failed network is visible and retry recovers", async ({ page }) => {
  await click(page, "analyst");
  const path = "**/api/chat";
  await page.route(path, (route) => route.abort("failed"));
  const failed = page.waitForEvent("requestfailed", (r) => r.url().endsWith("/api/chat"));
  await submit(page, "A02");
  await failed;
  await expect(el(page, "failure").last()).toBeVisible();
  await expect(el(page, "reply").filter({ hasText: /live AI/i })).toHaveCount(0);
  await page.unroute(path);
  const pending = page.waitForResponse(urlIsChat);
  await submit(page, "A02");
  expect((await pending).status()).toBe(200);
  await expect(el(page, "reply").last()).toContainText(/[−-]\$30\b/);
});
