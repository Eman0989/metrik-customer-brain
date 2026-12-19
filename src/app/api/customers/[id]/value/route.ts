import { part5Api } from "@/lib/intelligence/part5-api";

export const dynamic = "force-dynamic";
export async function GET(request:Request, context:{params:Promise<{id:string}>}) {
  return part5Api("customers/[id]/value",request, (await context.params).id);
}
