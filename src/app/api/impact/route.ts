import snapshot from "@/mocks/metrik-impact-v5.json";
export function GET() {
  return Response.json({
    success: true,
    data: snapshot.data.part8.impact,
    error: null,
    meta: snapshot.meta,
  });
}
