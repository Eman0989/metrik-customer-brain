import { NextResponse } from "next/server";
import { cookieName, matches, ticket } from "@/lib/agents/jury";
export const dynamic = "force-dynamic";
export function GET() {
  return new Response(
    `<!doctype html><html lang="en"><meta name="viewport" content="width=device-width"><title>METRIK · Presenter access</title><body style="color-scheme:dark;background:#0b0b0c;color:#f4f4f5;font:16px system-ui;max-width:380px;margin:15vh auto;padding:24px"><h1>METRIK</h1><p>Unlock live answers for this browser. The public demo works without a passcode.</p><form method="post"><label>Presenter passcode <input name="access" type="password" required autocomplete="current-password"></label><button>Unlock</button></form><p><a style="color:inherit" href="/">Continue with calculated answers</a></p></body></html>`,
    {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        "Content-Security-Policy":
          "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'",
      },
    },
  );
}
export async function POST(req: Request) {
  const key = process.env.METRIK_JURY_PASSWORD;
  if (
    !key ||
    req.headers.get("origin") !== "https://" + req.headers.get("host") ||
    !req.headers
      .get("content-type")
      ?.startsWith("application/x-www-form-urlencoded") ||
    Number(req.headers.get("content-length") || Infinity) > 512 ||
    !matches(new URLSearchParams(await req.text()).get("access") ?? "", key)
  )
    return new Response("Access denied", { status: 403 });
  const out = NextResponse.redirect(new URL("/", req.url), 303);
  out.headers.set("Cache-Control", "no-store");
  out.cookies.set(cookieName, ticket(key), {
    httpOnly: true,
    secure: true,
    path: "/",
    sameSite: "strict",
    maxAge: 14400,
  });
  return out;
}
