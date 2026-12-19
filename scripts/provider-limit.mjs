// Loaded only by the isolated, single-process demonstration server.
const limit = Number(process.env.METRIK_LIVE_BUDGET);
if (!Number.isSafeInteger(limit) || limit < 1 || limit > 60)
  throw Error("Set an approved request budget between 1 and 60");
const original = globalThis.fetch;
let calls = 0;
globalThis.fetch = async (input, init) => {
  const url = new URL(input instanceof Request ? input.url : input);
  if (url.hostname === "api.openai.com") {
    if (
      url.origin !== "https://api.openai.com" ||
      url.pathname !== "/v1/responses" ||
      calls >= limit
    )
      throw Error("Demo provider limit");
    calls++;
    console.log("OpenAI provider request %d of %d", calls, limit);
    const response = await original(input, { ...init, redirect: "error" });
    console.log("OpenAI HTTP status %d", response.status);
    return response;
  }
  if (!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname))
    throw Error("External requests disabled");
  return original(input, init);
};
