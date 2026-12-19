// Copy to the FRONTEND's src/app/api/chat/route.ts, or merge POST with its existing handler.
// Keep this demo frontend bound to loopback. Never publish an unauthenticated forwarding route.
export const runtime = "nodejs";
export const maxDuration = 35;
function unavailable(status: number, code: string) {
  return Response.json(
    { mode: "unavailable", error: { code } },
    { status, headers: { "cache-control": "no-store" } },
  );
}
export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (request.headers.has("x-metrik-hop")) return unavailable(508, "PROXY_LOOP");
  // Next can normalise 127.0.0.1 to localhost on the server. Compare with the original Host.
  const host=request.headers.get("host")??new URL(request.url).host
  if(!/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(host))return unavailable(403,"LOCAL_FRONTEND_ONLY")
  if (origin && origin !== new URL(request.url).protocol+"//"+host) return unavailable(403, "INVALID_ORIGIN");
  if (!/^application\/json(?:;|$)/i.test(request.headers.get("content-type") ?? ""))
    return unavailable(415, "EXPECTED_JSON");
  const base = process.env.METRIK_AGENT_URL,
    token = process.env.METRIK_DEMO_TOKEN;
  if (!base || !URL.canParse(base)) return unavailable(503, "BACKEND_CONFIG");
  const url = new URL(base);
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash ||
    !(url.protocol === "https:" || (local && url.protocol === "http:"))
  )
    return unavailable(503, "BACKEND_CONFIG");
  if (
    url.origin === new URL(request.url).origin ||
    (local && url.port === new URL(request.url).port)
  )
    return unavailable(508, "PROXY_LOOP");
  if (!local && (!token || token.length < 32)) return unavailable(503, "DEMO_AUTH_REQUIRED");
  const timeout = AbortSignal.timeout(29000);
  try {
    const headers = new Headers({
      "content-type": "application/json",
      accept: "text/event-stream",
      "x-metrik-hop": "1",
    });
    if (token) headers.set("authorization", "Bearer " + token);
    if (!local && process.env.METRIK_VERCEL_BYPASS)
      headers.set("x-vercel-protection-bypass", process.env.METRIK_VERCEL_BYPASS);
    const init: RequestInit & { duplex: "half" } = {
      method: "POST",
      headers,
      redirect: "manual",
      cache: "no-store",
      body: request.body,
      duplex: "half",
      signal: AbortSignal.any([request.signal, timeout]),
    };
    const upstream = await fetch(new URL("/api/chat", url), init);
    const type = upstream.headers.get("content-type") ?? "";
    if (
      (upstream.status >= 300 && upstream.status < 400) ||
      (!upstream.ok && !type.startsWith("application/json"))
    )
      return unavailable(upstream.status === 429 ? 429 : 502, "CHECK_BACKEND_ACCESS");
    if (upstream.ok && !type.startsWith("text/event-stream"))
      return unavailable(502, "INVALID_STREAM");
    const out = new Headers({
      "content-type": type,
      "cache-control": "no-store, no-transform",
      "x-accel-buffering": "no",
    });
    for (const k of ["x-vercel-ai-ui-message-stream", "retry-after"]) {
      const v = upstream.headers.get(k);
      if (v) out.set(k, v);
    }
    return new Response(upstream.body, { status: upstream.status, headers: out });
  } catch {
    return unavailable(
      timeout.aborted ? 504 : 502,
      timeout.aborted ? "BACKEND_TIMEOUT" : "BACKEND_UNREACHABLE",
    );
  }
}
