import { customerApi } from "@/lib/intelligence/api";

export const dynamic = "force-dynamic";
export async function GET(request: Request, context: { params: Promise<{id:string}> }) {
  return customerApi("customers/[id]/memory",request, (await context.params).id);
}
