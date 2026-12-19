import fs from "node:fs";
import general from "./reliability/general.json";
import original from "./independent-scenarios.json";
import { POST } from "../../src/app/api/chat/route";
import type { Citation, Activity, Action } from "../../src/types/chat";
import { score, summarize } from "./scoring";
async function run() {
  const live = process.argv.includes("--live");
  const recovery = process.argv.includes("--reliability");
  const extra = process.argv.includes("--general");
  if (extra && live) throw Error("Offline only");
  const scenarios = extra ? general : original;
  const file = recovery
    ? "tests/evaluation/reliability/" +
      (process.argv.includes("--final") ? "final-" : "") +
      (extra ? "general-results" : live ? "live" : "offline") +
      ".json"
    : "tests/evaluation/" +
      (process.argv.includes("--fresh")
        ? "run-" + Date.now()
        : live
          ? "live"
          : process.argv.includes("--repeat")
            ? "repeat"
            : "baseline") +
      ".json";
  if (fs.existsSync(file)) throw Error("Preserve previous run");
  let calls = 0,
    tokens: number | null = null;
  const fetcher = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    if (
      !live ||
      calls >= (recovery ? 60 : 20) ||
      !String(input instanceof Request ? input.url : input).startsWith("https://api.openai.com/")
    )
      throw Error("Request blocked");
    calls++;
    const response = await fetcher(input, { ...init, redirect: "error" });
    if (!response.body) return response;
    let buffer = "";
    const decoder = new TextDecoder();
    return new Response(
      response.body.pipeThrough(
        new TransformStream<Uint8Array, Uint8Array>({
          transform(chunk, c) {
            buffer += decoder.decode(chunk, { stream: true });
            const lines = buffer.split("\n");
            buffer = lines.pop()!;
            for (const line of lines)
              if (line.startsWith("data: {")) {
                const n = JSON.parse(line.slice(6)).response?.usage?.total_tokens;
                if (Number.isInteger(n)) tokens = (tokens ?? 0) + n;
              }
            c.enqueue(chunk);
          },
        }),
      ),
      { headers: response.headers, status: response.status },
    );
  };
  if (!live) {
    delete process.env.OPENAI_API_KEY;
    delete process.env.AI_GATEWAY_API_KEY;
  } else {
    process.loadEnvFile(".env.local");
    process.env.AI_PROVIDER = "openai";
    process.env.OPENAI_MODEL = "gpt-5.4-mini";
  }
  const rows = [];
  for (const { id, question, mode, dataset_scope } of live
    ? [...scenarios.slice(12), ...scenarios.slice(0, 12)]
    : scenarios) {
    if (live && calls >= (recovery ? 60 : 20)) break;
    tokens = null;
    const start = performance.now(),
      before = calls;
    const r = await POST(
      new Request("http://localhost/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          mode,
          dataset_scope,
          synthetic_demo: mode === "customer_consultant" || undefined,
          messages: [{ role: "user", content: question }],
        }),
      }),
    );
    const citations: Citation[] = [],
      activity: Activity[] = [],
      actions: Action[] = [];
    let code: string | undefined;
    let answer = "",
      response_mode = "unavailable";
    for (const line of (await r.text()).split("\n")) {
      if (!line.startsWith("data: {")) continue;
      const e = JSON.parse(line.slice(6));
      if (e.type === "text-delta") answer += e.delta;
      if (e.type === "data-status") {
        response_mode = e.data.mode;
        code = e.data.code;
      }
      if (e.type === "data-citation") citations.push(e.data);
      if (e.type === "data-activity") activity.push(e.data);
      if (e.type === "data-action") actions.push(e.data);
    }
    rows.push({
      id,
      question,
      mode,
      dataset_scope,
      http_status: r.status,
      code,
      answer,
      response_mode,
      citations,
      activity,
      actions,
      latency_ms: Math.round(performance.now() - start),
      tokens,
      provider_requests: calls - before,
    });
    fs.writeFileSync(file, JSON.stringify(rows, null, 2));
  }
  if (process.argv.includes("--fresh")) {
    for (const mode of new Set(rows.map((r) => r.response_mode))) {
      fs.writeFileSync(
        file + "." + mode + ".audit.json",
        JSON.stringify(
          summarize(rows.filter((r) => r.response_mode === mode).map((r) => score(r))),
          null,
          2,
        ),
      );
    }
    console.log(file);
  }
}
void run();
