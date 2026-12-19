import { hostedProvider } from "./jury";
import { ChatRequest } from "@/types/chat";
import { context } from "./conversation";
import { chat } from "./orchestrator";

let start = 0,
  count = 0;
function error(code: string, status: number) {
  return Response.json(
    { mode: "unavailable", error: { code } },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}
export async function handle(request: Request) {
  const now = Date.now();
  if (now - start >= 60000) {
    start = now;
    count = 0;
  }
  if (++count > 60) return error("REQUEST_LIMIT", 429);
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    return error("INVALID_REQUEST", 400);
  const reader = request.body?.getReader();
  if (!reader) return error("INVALID_REQUEST", 400);
  const decoder = new TextDecoder();
  let text = "",
    bytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.length;
      if (bytes > 24576) {
        void reader.cancel();
        return error("REQUEST_LIMIT", 413);
      }
      text += decoder.decode(value, { stream: true });
    }
    const parsed = ChatRequest.safeParse(JSON.parse(text + decoder.decode()));
    if (!parsed.success)
      return error(
        parsed.error.issues.some((i) => i.path[0] === "dataset_scope")
          ? "UNSUPPORTED_SCOPE"
          : "INVALID_REQUEST",
        400,
      );
    return chat(
      context(parsed.data),
      request.signal,
      process.env.METRIK_PUBLIC_DEMO === "1"
        ? hostedProvider(request)
        : undefined,
    );
  } catch (e) {
    if (
      e instanceof Error &&
      ["INVALID_CUSTOMER", "INVALID_SEGMENT"].includes(e.message)
    )
      return error(e.message, 404);
    return error("INVALID_REQUEST", 400);
  }
}
