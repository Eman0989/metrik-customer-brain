import { it, expect, vi, afterEach } from "vitest";
import { advance, permitted, ticket, cookieName } from "@/lib/agents/jury";
afterEach(() => vi.unstubAllEnvs());
it("reserves at most 50 lifetime calls, with eight per rolling minute", () => {
  let s = { used: 0, recent: [] as number[] };
  for (let i = 0; i < 50; i++) s = advance(s, i * 10000);
  expect(() => advance(s, 10000000)).toThrow();
  expect(() => advance({ used: 8, recent: Array(8).fill(100) }, 101)).toThrow();
  expect(() => advance({ used: -1, recent: [] }, 101)).toThrow();
});
it("requires a presenter ticket and same origin", () => {
  const key = crypto.randomUUID();
  vi.stubEnv("METRIK_JURY_PASSWORD", key);
  const req = (cookie: string, origin = "https://demo.test") =>
    new Request("https://demo.test/api/chat", {
      headers: { host: "demo.test", origin, cookie: cookieName + "=" + cookie },
    });
  expect(permitted(req(ticket(key)))).toBe(true);
  expect(permitted(req("no"))).toBe(false);
  expect(permitted(req(ticket(key), "https://foreign.test"))).toBe(false);
});
