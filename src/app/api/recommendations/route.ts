import { customerApi } from "@/lib/intelligence/api";

export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  return customerApi("recommendations",request);
}
