import fs from "node:fs";
import { parseEnv } from "node:util";
import { frontend, handshake } from "../tests/e2e/preflight.mjs";
const env = fs.existsSync(".env.local") ? parseEnv(fs.readFileSync(".env.local", "utf8")) : {};
const base = process.env.METRIK_HEALTH_URL || "http://127.0.0.1:3001";
const url = new URL(base);
if (!["127.0.0.1", "localhost"].includes(url.hostname) || !["3001", "3003"].includes(url.port))
  throw Error("Only local demo servers");
const headers =
  url.port === "3003"
    ? { authorization: "Bearer " + fs.readFileSync(process.env.METRIK_TOKEN_FILE, "utf8").trim() }
    : {};
console.log(
  "Server OpenAI key configured:",
  !!(process.env.OPENAI_API_KEY || env.OPENAI_API_KEY)?.trim(),
  "• prepared live model gpt-5.4-mini • no provider call",
);
async function check(label, op) {
  try {
    console.log(label, await op());
  } catch (e) {
    console.error(label, "BLOCKED", e.cause?.code || e.message);
    process.exitCode = 1;
  }
}
async function get(path) {
  const r = await fetch(new URL("/api/" + path, url), {
    headers,
    signal: AbortSignal.timeout(5000),
    redirect: "error",
  });
  if (!r.ok) throw Error("HTTP " + r.status);
  const json = await r.json();
  if (!json.success) throw Error("Invalid API envelope");
  return json;
}
await check("Backend", async () => {
  const x = await get("customers?dataset_scope=preview_v2");
  if (x.meta.pagination.total !== 24) throw Error("Preview count mismatch");
  return "24 preview accounts";
});
await check("Knowledge", async () => {
  const result = await get("evidence");
  if (result.meta.pagination.total !== 58 || !result.data[0]?.source_id)
    throw Error("Evidence or source mismatch");
  return "58 public records with source references";
});
let mode;
await check("Backend chat", async () => {
  mode = await handshake(base, headers);
  if (!["DEMO_OFFLINE", "CONFIGURED_UNPROVEN"].includes(mode)) throw Error(mode);
  return "SDK stream completed • " + mode;
});
await check("Frontend", async () => {
  const origin = new URL(frontend);
  if (
    !["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname) ||
    ["3001", "3003"].includes(origin.port)
  )
    throw Error("Expected local frontend");
  const r = await fetch(origin, { signal: AbortSignal.timeout(5000), redirect: "error" });
  if (
    !r.ok ||
    !r.headers.get("content-type")?.includes("text/html") ||
    !/metrik/i.test(await r.text())
  )
    throw Error("Dashboard unavailable");
  const state = await handshake(frontend, { origin: origin.origin });
  if (state !== mode) throw Error("Frontend points at another mode");
  return "HTML and chat reachable • " + state + " • UI unverified";
});
