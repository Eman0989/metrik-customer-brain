import { createHmac, timingSafeEqual } from "node:crypto";
import { get, put } from "@vercel/blob";
import { createOpenAI } from "@ai-sdk/openai";
import { z } from "zod";

export const ledger = "budget/jury-v1.json";
const state = z.strictObject({
  used: z.int().min(0).max(50),
  recent: z.array(z.int().nonnegative()).max(8),
});
export const cookieName = "__Host-metrik";
export function matches(a: string, b: string) {
  const x = Buffer.from(a),
    y = Buffer.from(b);
  return y.length >= 32 && x.length === y.length && timingSafeEqual(x, y);
}
export function ticket(key: string) {
  return createHmac("sha256", key)
    .update("metrik-jury-session-v1")
    .digest("hex");
}
export function permitted(req: Request) {
  const key = process.env.METRIK_JURY_PASSWORD;
  const origin = req.headers.get("origin");
  const cookie = req.headers
    .get("cookie")
    ?.split(/;\s*/)
    .find((x) => x.startsWith(cookieName + "="))
    ?.slice(cookieName.length + 1);
  return (
    !!key &&
    key.length >= 32 &&
    origin === "https://" + req.headers.get("host") &&
    matches(cookie ?? "", ticket(key))
  );
}
export function advance(input: unknown, now: number) {
  const current = state.parse(input);
  const recent = current.recent.filter((t) => t > now - 60000);
  if (current.used >= 50 || recent.length >= 8)
    throw Error("Demo quota reached");
  return { used: current.used + 1, recent: [...recent, now] };
}
export async function reserve(signal: AbortSignal) {
  const file = await get(ledger, {
    access: "private",
    useCache: false,
    abortSignal: signal,
  });
  if (file?.statusCode !== 200 || !file.blob.etag)
    throw Error("Budget unavailable");
  const next = advance(await new Response(file.stream).json(), Date.now());
  // Losing a concurrent write or an ambiguous upload consumes no additional provider call.
  const saved = await put(ledger, JSON.stringify(next), {
    access: "private",
    allowOverwrite: true,
    addRandomSuffix: false,
    ifMatch: file.blob.etag,
    abortSignal: signal,
  });
  if (!saved.etag || saved.etag === file.blob.etag)
    throw Error("Reservation unconfirmed");
}
export function hostedProvider(req: Request) {
  if (
    !permitted(req) ||
    !process.env.OPENAI_API_KEY ||
    !process.env.BLOB_READ_WRITE_TOKEN ||
    process.env.METRIK_DEMO_OFFLINE === "1"
  )
    return { code: "DEMO_OFFLINE" };
  const model = createOpenAI({
    apiKey: process.env.OPENAI_API_KEY,
    baseURL: "https://api.openai.com/v1",
    fetch: async (input, init) => {
      const url = new URL(input instanceof Request ? input.url : input);
      if (
        url.href !== "https://api.openai.com/v1/responses" ||
        init?.method !== "POST"
      )
        throw Error("Unsupported provider endpoint");
      const signal = AbortSignal.any([
        req.signal,
        AbortSignal.timeout(6000),
        ...(init.signal ? [init.signal] : []),
      ]);
      await reserve(signal);
      signal.throwIfAborted();
      return fetch(input, { ...init, redirect: "error", cache: "no-store" });
    },
  }).responses("gpt-5.4-mini");
  return { model };
}
