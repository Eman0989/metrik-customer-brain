import { createOpenAI } from "@ai-sdk/openai";
import { createGateway } from "ai";
export function provider(
  env: Record<string, string | undefined> = process.env,
) {
  if (
    env.VERCEL ||
    env.METRIK_PUBLIC_DEMO === "1" ||
    env.METRIK_DEMO_OFFLINE === "1"
  )
    return { code: "DEMO_OFFLINE" };
  const choice = env.AI_PROVIDER || "openai";
  if (choice !== "openai" && choice !== "gateway")
    return { code: "INVALID_PROVIDER" };
  const direct = choice === "openai";
  const apiKey = direct ? env.OPENAI_API_KEY : env.AI_GATEWAY_API_KEY;
  const model = direct
    ? env.OPENAI_MODEL?.trim() || "gpt-5.4-mini"
    : env.AI_GATEWAY_MODEL;
  if (!apiKey?.trim()) return { code: "MISSING_CREDENTIALS" };
  if (!model?.trim()) return { code: "MISSING_MODEL" };
  return {
    model: direct
      ? createOpenAI({ apiKey }).responses(model)
      : createGateway({ apiKey })(model),
  };
}
