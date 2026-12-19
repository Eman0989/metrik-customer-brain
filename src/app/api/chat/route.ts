import { handle } from "@/lib/agents/guardrails";
import { authorized } from "@/lib/agents/demo-access";
export const runtime = "nodejs";
export const maxDuration = 30;

let active = 0;
export async function POST(request: Request) {
  if (!authorized(request))
    return Response.json({ mode: "unavailable", error: { code: "UNAUTHORIZED" } }, { status: 401 });
  if (active >= 4)
    return Response.json(
      { mode: "unavailable", error: { code: "REQUEST_LIMIT" } },
      { status: 429, headers: { "retry-after": "5" } },
    );
  active++;
  let closed = false;
  function release() {
    if (!closed) {
      closed = true;
      active--;
    }
  }
  try {
    const response = await handle(request);
    if (!response.ok || !response.body) {
      release();
      return response;
    }
    const pipe = new TransformStream<Uint8Array, Uint8Array>();
    void response.body
      .pipeTo(pipe.writable, { signal: request.signal })
      .catch(() => {})
      .finally(release);
    return new Response(pipe.readable, { status: response.status, headers: response.headers });
  } catch {
    release();
    return Response.json({ mode: "unavailable", error: { code: "CHAT_FAILURE" } }, { status: 503 });
  }
}
