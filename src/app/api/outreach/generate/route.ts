import { handle } from "@/lib/outbound/api";
export const runtime = "nodejs";
export async function POST(req: Request) {
  return handle("generate", req);
}
