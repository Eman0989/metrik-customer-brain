import { ScopeSchema } from "@/types/value";
import { metrikDemoV2 } from "@/mocks/preview-v2";
import { EvidenceRequestSchema, EvidenceResponseSchema, type DataOrigin } from "@/types";
import { searchEvidence } from "@/lib/knowledge/retrieval";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(request: Request) {
  let origin: DataOrigin = "public_research";
  const meta = () => ({ schema_version:"1.0.0", data_origins:[origin], source_ids:[], pagination:null });
  const failure = (status:number) => Response.json(EvidenceResponseSchema.parse({
    success:false, data:null, meta:meta(),
    error:status === 400 ? { code:"invalid_request", message:"Invalid evidence query" }
      : { code:"internal_error", message:"Knowledge snapshot unavailable" },
  }),{status});
  const args = new URL(request.url).searchParams;
  const query = new Map<string,string>();
  for (const [raw,value] of args) {
    const key = raw.replace(/^filters\[([a-z_]+)\]$/,"$1");
    const name = key === "source" ? "source_id" : key === "limit" ? "page_size" :
      key === "search" || key === "query" ? "q" : key;
    if (query.has(name) || value.length > 512) return failure(400);
    query.set(name,value);
  }
  const { page,page_size,sort_by,sort_order,dataset_scope,...filters } = Object.fromEntries(query);
  if(dataset_scope!==undefined) {
    if(filters.data_origin!==undefined || !ScopeSchema.safeParse(dataset_scope).success) return failure(400);
    filters.data_origin=dataset_scope==="preview_v2"?"synthetic":dataset_scope;
  }
  const number = (v?:string) => v === undefined ? undefined : /^\d+$/.test(v) ? Number(v) : NaN;
  const parsed = EvidenceRequestSchema.safeParse({
    page:number(page), page_size:number(page_size), sort_by,sort_order,filters,
  });
  if (!parsed.success) return failure(400);
  const params = parsed.data;
  origin = params.filters?.data_origin ?? origin;
  try {
    if(dataset_scope==="preview_v2") {
      const f=params.filters;
      const rows=metrikDemoV2.data.evidence.filter(e=>
        !f?.source_id && !f?.sentiment && !f?.topic && (!f?.customer_id||e.customer_id===f.customer_id) &&
        (!f?.q||e.claim.toLowerCase().includes(f.q.toLowerCase())));
      const n=params.page??1,size=params.page_size??20;
      return Response.json({success:true,error:null,data:rows.slice((n-1)*size,n*size),
        meta:{...meta(),dataset_scope,pagination:{page:n,page_size:size,total:rows.length}}});
    }
    const result = searchEvidence("",{ ...params.filters, page:params.page, limit:params.page_size,
      sort_by:params.sort_by, sort_order:params.sort_order });
    return Response.json(EvidenceResponseSchema.parse({
      success:true, error:null, data:result.items.map(item => item.evidence),
      meta:{ ...meta(), dataset_scope, source_ids:[...new Set(result.items.map(item => item.citation.source_id))],
        pagination:{page:result.page,page_size:result.limit,total:result.total} },
    }));
  } catch {
    return failure(500);
  }
}
