import { timingSafeEqual } from "node:crypto";

export function authorized(req: Request) {
  if (
    process.env.METRIK_PUBLIC_DEMO === "1" &&
    !process.env.METRIK_DEMO_TOKEN &&
    process.env.METRIK_REQUIRE_AUTH !== "1"
  )
    return true;
  const key = process.env.METRIK_DEMO_TOKEN;
  if (!process.env.VERCEL && !key && process.env.METRIK_REQUIRE_AUTH !== "1")
    return true;
  if (!key || key.length < 32) return false;
  const received = Buffer.from(req.headers.get("authorization") ?? "");
  const expected = Buffer.from("Bearer " + key);
  return (
    received.length === expected.length && timingSafeEqual(received, expected)
  );
}
export const readOnly = () =>
  process.env.METRIK_PUBLIC_DEMO === "1" ||
  !!process.env.VERCEL ||
  process.env.METRIK_READ_ONLY === "1";
