import {z} from "zod";
import {ApiFailureSchema,ApiMetaSchema,ApiResponseSchema} from "../../types/api";
import {EntityIdSchema} from "../../types/common";
import {ScopeSchema,WorkflowSchema,PatternSchema,SuccessSchema,UseCaseSchema,NegativeSchema,
  ValueSchema,MatrixSchema,TimeSchema,type Scope} from "../../types/value";
import {CohortSchema} from "../segmentation/reverse-icp";
import {MissingRecord} from "../knowledge/retrieval";
import {metrikDemoV2,previewRevenue} from "../../mocks/preview-v2";
import {getCandidateCompanies,accountReview,getNegativeICP,getReverseICP,getSuccessPatterns,getRecommendedWorkflows,
  getReasonsToLeave,getReasonsToStay,getUseCases} from "../knowledge/part5/tools";

type Existing="overview"|"customers"|"customers/[id]"|"customers/[id]/memory"|"signals"|"intelligence"|"recommendations";
type Focused="segments"|"use-cases"|"intelligence/retention"|"intelligence/success-patterns"|"customers/[id]/value"|"customers/[id]/workflows";
const Review=z.object({value:ValueSchema,matrix:MatrixSchema,time_to_value:TimeSchema,diagnosis:NegativeSchema,
  contribution:z.int().nullable(),contribution_basis:z.string(),period:z.string().nullable(),
  currency:z.string().nullable(),revenue_basis:z.string()});
const items={
  "segments":z.union([CohortSchema,NegativeSchema]),
  "use-cases":UseCaseSchema,
  "intelligence/retention":PatternSchema,
  "intelligence/success-patterns":SuccessSchema,
  "customers/[id]/workflows":WorkflowSchema,
};
export const FocusedResponses={
  "customers/[id]/value":ApiResponseSchema(Review),
  "segments":ApiResponseSchema(items["segments"].array(),true),
  "use-cases":ApiResponseSchema(items["use-cases"].array(),true),
  "intelligence/retention":ApiResponseSchema(items["intelligence/retention"].array(),true),
  "intelligence/success-patterns":ApiResponseSchema(items["intelligence/success-patterns"].array(),true),
  "customers/[id]/workflows":ApiResponseSchema(items["customers/[id]/workflows"].array(),true),
} satisfies Record<Focused,z.ZodType>;

function summary(scope:Scope) {
  return {candidate_companies:scope==="public_research"?getCandidateCompanies():[],reverse_icp:getReverseICP({scope}),negative_icp:getNegativeICP({scope,limit:100}),
    success_patterns:getSuccessPatterns({scope}),reasons_to_stay:getReasonsToStay({scope}),
    reasons_to_leave:getReasonsToLeave({scope}),use_cases:getUseCases({scope})};
}

export function part5Api(route:Existing|Focused,request:Request,id?:string,
  legacy?:(r:Existing,req:Request,id?:string,scoped?:boolean)=>Response):Response {
  const url=new URL(request.url),q=url.searchParams;
  let scope:Scope="public_research";
  const meta=(pagination:unknown=null)=>ApiMetaSchema.parse({schema_version:"1.0.0",dataset_scope:scope,
    data_origins:[scope==="preview_v2"?"synthetic":scope],source_ids:[],pagination});
  function fail(status:number) {
    return Response.json(ApiFailureSchema.parse({success:false,data:null,meta:meta(),
      error:status===404?{code:"not_found",message:"Unknown customer in dataset"}:
        status===400?{code:"invalid_request",message:"Invalid scope or query"}:
        {code:"internal_error",message:"Intelligence unavailable"}}),{status});
  }
  try {
    if(new Set(q.keys()).size!==q.size || (q.has("dataset_scope")&&q.has("data_origin")) ||
      (id!==undefined && !EntityIdSchema.safeParse(id).success)) return fail(400);
    const parsed=ScopeSchema.safeParse(q.get("dataset_scope")??q.get("data_origin")??"public_research");
    if(!parsed.success) return fail(400);
    scope=parsed.data;
    q.delete("dataset_scope"); q.delete("data_origin");
    if(legacy && scope!=="preview_v2") {
      q.set("data_origin",scope);
      const response=legacy(route as Existing,new Request(url),id,true);
      return response;
    }
    const allowed=["page","limit","page_size",...({
      "segments":["segment_type","industry"],"use-cases":["industry","id"],
      "intelligence/retention":["direction"],"intelligence/success-patterns":["industry"],
      "recommendations":["customer_id","action"],"customers":["customer_status","industry"],
      "customers/[id]/memory":["event_type"],
    } as Record<string,string[]>)[route]??[]];
    if([...q.keys()].some(k=>!allowed.includes(k)) || (q.has("limit")&&q.has("page_size")))return fail(400);
    const n=Number(q.get("page")??1),limit=Number(q.get("limit")??q.get("page_size")??20);
    if(["customers/[id]","customers/[id]/value","overview","intelligence"].includes(route)&&q.size) return fail(400);
    if(!Number.isSafeInteger(n)||n<1||!Number.isInteger(limit)||limit<1||limit>100)return fail(400);
    const filters={scope,limit:100,industry:q.get("industry")??undefined};
    const ok=(data:unknown,pagination:unknown=null)=>{
      const body={success:true,data,error:null,meta:meta(pagination)};
      const validator=FocusedResponses[route as Focused];
      return Response.json(validator?validator.parse(body):body);
    };
    function list(rows:unknown[]) {
      return ok(rows.slice((n-1)*limit,n*limit),{page:n,page_size:limit,total:rows.length});
    }
    if(route==="customers/[id]/value")return ok(accountReview(id!,scope));
    if(route==="customers/[id]/workflows")return list(getRecommendedWorkflows(id!,scope));
    if(route==="segments"){
      const kind=q.get("segment_type")??"reverse_icp";
      if(kind==="negative_icp")return list(getNegativeICP(filters));
      if(kind!=="reverse_icp")return fail(400);
      return list(getReverseICP(filters));
    }
    if(route==="intelligence/retention"){
      const direction=q.get("direction");
      if(direction && !["stay","leave"].includes(direction))return fail(400);
      return list([...(direction==="leave"?[]:getReasonsToStay(filters)),...(direction==="stay"?[]:getReasonsToLeave(filters))]);
    }
    if(route==="use-cases")return list(getUseCases({...filters,id:q.get("id")??undefined}));
    if(route==="intelligence/success-patterns")return list(getSuccessPatterns(filters));
    const d=metrikDemoV2.data;
    const customer=d.customers.find(c=>c.customer_id===id);
    if(id && !customer)return fail(404);
    const same=(row:{customer_id:string})=>row.customer_id===id;
    if(route==="overview")return ok({customer_count:d.customers.length,prospect_count:d.prospects.length,
      signal_count:null,...previewRevenue});
    if(route==="customers")return list(d.customers.filter(c=>(!filters.industry||filters.industry===c.industry)&&
      (!q.has("customer_status")||q.get("customer_status")===c.customer_status)));
    if(route==="customers/[id]")return ok({customer,company:null,discovery:d.discovery.filter(same),
      usage:d.usage.filter(same),profitability:d.profitability.filter(same),part5:Review.parse(accountReview(id!,scope))});
    if(route==="customers/[id]/memory")return list(d.events.filter(e=>same(e)&&(!q.has("event_type")||q.get("event_type")===e.type)));
    if(route==="recommendations")return list(d.recommendations.filter(r=>(!q.has("customer_id")||q.get("customer_id")===r.customer_id)
      &&(!q.has("action")||q.get("action")===r.action)).map(r=>({...r,part5:Review.parse(accountReview(r.customer_id,scope))})));
    if(route==="intelligence")return ok({nodes:[],edges:[],sources:[],groups:[],reported_companies:[],part5:summary(scope)});
    return list([]);
  } catch(e) {return fail(e instanceof MissingRecord?404:e instanceof z.ZodError?400:500);}
}

export {summary as scopeSummary};
