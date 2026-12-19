import { part5Api } from "@/lib/intelligence/part5-api";

export const dynamic = "force-dynamic";
export async function GET(request:Request) {
  return part5Api("intelligence/success-patterns",request);
}
