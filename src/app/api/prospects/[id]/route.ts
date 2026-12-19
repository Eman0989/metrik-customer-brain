import { handle } from "@/lib/outbound/api";
export const runtime = "nodejs";
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return handle("detail", req, (await ctx.params).id);
}
