import { handle } from "@/lib/outbound/api";
export const runtime = "nodejs";
export async function GET(req: Request) {
  return handle("prospects", req);
}
