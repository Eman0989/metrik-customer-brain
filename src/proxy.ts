import { NextResponse } from "next/server";
import { authorized } from "./lib/agents/demo-access";

export function proxy(request: Request) {
  if (!authorized(request))
    return Response.json(
      { mode: "unavailable", error: { code: "UNAUTHORIZED" } },
      { status: 401, headers: { "cache-control": "no-store" } },
    );
  return NextResponse.next();
}
export const config = { matcher: "/:path*" };
