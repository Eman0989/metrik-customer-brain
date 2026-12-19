import {accountReview} from "../knowledge/part5/tools";
import {ScopeSchema} from "../../types/value";
import { part5Api, scopeSummary } from "./part5-api";
import { ApiContracts, ApiFailureSchema, DataOriginSchema, SourceSchema, type DataOrigin } from "../../types";
import { read,safePath } from "../knowledge/filesystem";
import { brainRoot } from "../knowledge/manifest";
import { MissingRecord } from "../knowledge/retrieval";
import { customerIds,getCustomerProfile,getCustomerTimeline } from "../memory/customer-memory";
import { researchIntelligence,reportedCompanies } from "./research-intelligence";
import { detectSignals } from "./signal-engine";
import { decide } from "./decision-engine";

type Route = "overview"|"customers"|"customers/[id]"|"customers/[id]/memory"|"signals"|"intelligence"|"recommendations";

function graph(origin:DataOrigin) {
  if (origin!=="public_research" && origin!=="synthetic") return {nodes:[],edges:[],sources:[],groups:[]};
  const base = brainRoot(origin==="synthetic" ? safePath(process.cwd(),"demo") : process.cwd());
  const paths = read(base,"indexes/paths.json") as Record<string,string>;
  const sources = Object.entries(paths).filter(([key])=>key.startsWith("source:"))
    .map(([,file])=>SourceSchema.parse(read(base,file)));
  if (sources.some(s=>s.data_origin!==origin)) throw Error("Graph origin mismatch");
  return {nodes:read(base,"relationships/nodes.json"),edges:read(base,"relationships/edges.json"),
    sources,reported_companies:origin==="public_research" ? reportedCompanies() : [],groups:origin==="public_research" ? researchIntelligence() : []};
}

export function customerApi(route:Route, request:Request, id?:string,scoped=false):Response {
  if(new URL(request.url).searchParams.has("dataset_scope"))
    return part5Api(route,request,id,customerApi);
  const contract = ApiContracts[`GET /api/${route}` as const];
  let origin:DataOrigin="public_research";
  const meta = (source_ids:string[]=[],pagination:unknown=null)=>({
    schema_version:"1.0.0",data_origins:[origin],source_ids,pagination,
  });
  function failure(status:number) {
    const error = status===400 ? {code:"invalid_request",message:"Invalid query"} :
      status===404 ? {code:"not_found",message:"Customer unavailable in this origin"} :
      {code:"internal_error",message:"Knowledge snapshot unavailable"};
    return Response.json(ApiFailureSchema.parse({success:false,data:null,error,meta:meta()}),{status});
  }
  function ok(data:unknown, sources:string[]=[], pagination:unknown=null) {
    const body=contract.response.parse({success:true,error:null,data,meta:meta(sources,pagination)});
    if(!scoped || !body.success) return Response.json(body);
    const dataset=ScopeSchema.parse(origin);
    body.meta.dataset_scope=dataset;
    const result=body.data;
    if(route==="intelligence") return Response.json({...body,data:{...result,part5:scopeSummary(dataset)}});
    if(route==="customers/[id]") return Response.json({...body,data:{...result,part5:accountReview(id!,dataset)}});
    if(route==="recommendations" && Array.isArray(result)) return Response.json({...body,data:result.map(row=>
      "customer_id" in row && row.customer_id ? {...row,part5:accountReview(row.customer_id,dataset)} : row)});
    return Response.json(body);
  }
  try {
    const query = new Map<string,string>();
    for (const [raw,v] of new URL(request.url).searchParams) {
      const key = raw==="limit" ? "page_size" : raw.replace(/^filters\[([a-z_]+)\]$/,"$1");
      if (query.has(key) || !v || v.length>256) return failure(400);
      query.set(key,v);
    }
    const {data_origin,page,page_size,sort_by,sort_order,...filters} = Object.fromEntries(query);
    const scope = DataOriginSchema.safeParse(data_origin ?? "public_research");
    if (!scope.success) return failure(400);
    origin=scope.data;
    const paged = !["overview","customers/[id]","intelligence"].includes(route);
    const number = (v:string|undefined, fallback:number)=>v===undefined ? fallback : /^\d+$/.test(v) ? Number(v):NaN;
    const n=number(page,1), size=number(page_size,20);
    const params = paged ? {page:n,page_size:size,sort_by,sort_order,filters} : {};
    if (!paged && query.size>Number(data_origin!==undefined)) return failure(400);
    if (!contract.request.safeParse({...params,data_origin:origin,...(id===undefined?{}:{id})}).success)
      return failure(400);
    if (route==="intelligence") {
      const data=graph(origin);
      return ok(data,data.sources.map(s=>s.source_id));
    }
    const profiles = (id ? [id] : customerIds(origin)).map(key=>getCustomerProfile(key,origin));
    const refs = (keys:string[])=>[...new Set(profiles.filter(p=>keys.includes(p.customer.customer_id))
      .flatMap(p=>p.evidence.map(e=>e.source_id)))];
    if (route==="customers/[id]") {
      const p=profiles[0];
      const {customer,company,discovery,usage,profitability}=p;
      return ok({customer,company,discovery,usage,profitability,analysis:detectSignals(p).analysis},refs([customer.customer_id]));
    }
    const results = profiles.map(p=>({p,result:detectSignals(p)}));
    const signals = results.flatMap(r=>r.result.signals);
    if (route==="overview") return ok({customer_count:profiles.length,prospect_count:null,
      signal_count:signals.length},refs(profiles.map(p=>p.customer.customer_id)));
    const rows:Record<string,unknown>[] = route==="customers" ? profiles.map(p=>p.customer) :
      route==="signals" ? signals : route==="recommendations" ? results.map(({p,result})=>decide(p,result)) :
      getCustomerTimeline(id!,origin);
    const selected = rows.filter(row=>Object.entries(filters).every(([key,v])=>row[key]===v));
    if (sort_by) selected.sort((a,b)=>{
      const x=a[sort_by],y=b[sort_by];
      const cmp=typeof x==="number" && typeof y==="number" ? x-y :
        /timestamp|_at$|_date$/.test(sort_by) && x && y ? Date.parse(String(x))-Date.parse(String(y)) :
        String(x??"").localeCompare(String(y??""));
      return sort_order==="desc" ? -cmp:cmp;
    });
    else if (sort_order==="desc") selected.reverse();
    const data=selected.slice((n-1)*size,n*size);
    return ok(data,refs(data.map(r=>String(r.customer_id))),{page:n,page_size:size,total:selected.length});
  } catch (error) {
    return failure(error instanceof MissingRecord ? 404 : 500);
  }
}
