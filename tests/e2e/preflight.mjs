import { pathToFileURL } from "node:url";
export const frontend = process.env.METRIK_FRONTEND_URL || "http://127.0.0.1:3000";
export async function handshake(base, headers = {}) {
  const response = await fetch(new URL("/api/chat", base), {
    method: "POST",
    headers: { ...headers, "content-type": "application/json" },
    redirect: "error",
    signal: AbortSignal.timeout(6000),
    body: JSON.stringify({
      mode: "internal_analyst",
      dataset_scope: "preview_v2",
      messages: [{ role: "user", content: "Hello" }],
    }),
  });
  if (
    !response.ok ||
    !response.headers.get("content-type")?.startsWith("text/event-stream") ||
    response.headers.get("x-vercel-ai-ui-message-stream") !== "v1"
  )
    throw Error("Chat protocol HTTP " + response.status);
  const text = await response.text();
  const parts = text
    .split("\n")
    .filter((l) => l.startsWith("data: {"))
    .map((l) => JSON.parse(l.slice(6)));
  if (
    !parts.some((p) => p.type === "text-delta") ||
    !parts.some((p) => p.type === "finish") ||
    !text.includes("[DONE]")
  )
    throw Error("Incomplete greeting stream");
  const status = parts.find((p) => p.type === "data-status")?.data;
  if (status?.mode !== "deterministic_fallback") throw Error("Unexpected greeting status");
  return status.code || "CONFIGURED_UNPROVEN";
}
export async function preflight() {
  const url = new URL(frontend);
  if (
    !["127.0.0.1", "localhost", "[::1]"].includes(url.hostname) ||
    ["3001", "3003"].includes(url.port)
  )
    throw Error("Use Maciej's local frontend origin");
  const r = await fetch(frontend, { signal: AbortSignal.timeout(5000), redirect: "error" });
  if (!r.ok || !r.headers.get("content-type")?.includes("text/html"))
    throw Error("Dashboard HTML unavailable");
  if (!/metrik/i.test(await r.text())) throw Error("Unrecognised frontend HTML");
  const status = await handshake(frontend, { origin: url.origin });
  if (status !== "DEMO_OFFLINE")
    throw Error("Offline backend required for E2E. No paid prompts sent.");
  console.log("Frontend HTML and offline chat proxy reachable. Browser assertions still required.");
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url)
  preflight().catch((e) => {
    console.error("BLOCKED before browser tests:", e.cause?.code || e.message);
    process.exitCode = 2;
  });
