import {z} from "zod";
import {ScopeSchema,PatternSchema,UseCaseSchema,type Scope} from "../../../types/value";
import {CompanySchema} from "../../../types/company";
import {EntityIdSchema,IdListSchema} from "../../../types/common";
import {createBrain,getEvidenceById,MissingRecord} from "../retrieval";
import {brainRoot} from "../manifest";
import {read,safePath} from "../filesystem";
import {cohort,factsFor} from "../../intelligence/datasets";
import {assessValue} from "../../intelligence/value-realisation";
import {valueMatrix} from "../../intelligence/value-matrix";
import {timeToValue} from "../../intelligence/time-to-value";
import {recommendWorkflows} from "../../intelligence/workflow-recommender";
import {reverseICP} from "../../segmentation/reverse-icp";
import {negativeICP} from "../../segmentation/negative-icp";
import {successPatterns} from "../../segmentation/success-patterns";
import {metrikDemoV2} from "../../../mocks/preview-v2";

const FiltersSchema=z.strictObject({scope:ScopeSchema.default("public_research"),limit:z.int().min(1).max(100).default(20),
  offset:z.int().nonnegative().default(0),id:EntityIdSchema.optional(),industry:z.string().min(1).optional()});
export type Filters=z.input<typeof FiltersSchema>;
const filters=(input:Filters={})=>FiltersSchema.parse(input);
const page=<T>(values:T[],f:ReturnType<typeof filters>)=>values.slice(f.offset,f.offset+f.limit);
const base=()=>brainRoot(process.cwd());
function catalog() {
  return z.object({use_cases:IdListSchema,stay:IdListSchema,leave:IdListSchema})
    .parse(read(base(),"indexes/part5.json"));
}
export function getUseCases(input:Filters={}) {
  const f=filters(input);
  if(f.scope!=="public_research")return [];
  const ids=catalog().use_cases.filter(id=>!f.id || id===f.id);
  return page(ids.map(id=>UseCaseSchema.parse(read(base(),"intelligence/use_cases/"+id+".json")))
    .filter(c=>!f.industry || c.applicable_industries.includes(f.industry)),f);
}
function patterns(direction:"stay"|"leave",input:Filters) {
  const f=filters(input);
  if(f.scope!=="public_research")return [];
  const ids=page(catalog()[direction].filter(id=>!f.id||id===f.id),f);
  return ids.map(id=>PatternSchema.parse(read(base(),"intelligence/retention_patterns/"+id+".json")));
}
export const getReasonsToStay=(f:Filters={})=>patterns("stay",f);
export const getReasonsToLeave=(f:Filters={})=>patterns("leave",f);
export const getCustomerValue=(id:string,s:Scope)=>assessValue(factsFor(id,s));
export const getValueMatrix=(id:string,s:Scope)=>valueMatrix(factsFor(id,s));
export const getTimeToValue=(id:string,s:Scope)=>timeToValue(factsFor(id,s));
export const getRecommendedWorkflows=(id:string,s:Scope)=>recommendWorkflows(factsFor(id,s),getUseCases());
export function compareCustomerValue(ids:string[],scope:Scope) {
  ScopeSchema.parse(scope);
  return IdListSchema.max(20).parse(ids).map(id=>getCustomerValue(id,scope));
}
export function getSupportingEvidence(ids:string[],scope:Scope) {
  ScopeSchema.parse(scope);
  return IdListSchema.max(20).parse(ids).map(id=>{
    if(scope==="preview_v2") {
      const row=metrikDemoV2.data.evidence.find(e=>e.evidence_id===id);
      if(!row) throw new MissingRecord("Unknown preview evidence");
      return {dataset_scope:scope,evidence_id:id,claim:row.claim,source_id:null,url:null};
    }
    if(scope==="internal_telemetry") throw new MissingRecord("No telemetry");
    const e=scope==="synthetic"?createBrain(safePath(process.cwd(),"demo"),false).getEvidenceById(id):getEvidenceById(id);
    if(e.data_origin!==scope) throw new MissingRecord("Origin mismatch");
    return {dataset_scope:scope,evidence_id:id,claim:e.claim,source_id:e.source_id,url:e.research?.source_url??null};
  });
}
export function getCandidateCompanies() {
  return CompanySchema.extend({reported_use_cases:IdListSchema,profitability:z.null(),retention:z.null(),
    limitations:z.string().array()}).array().max(100).parse(read(base(),"intelligence/reverse_icp/public_research.json"));
}
export function getReverseICP(input:Filters={}) {
  const f=filters(input);
  return page(reverseICP(cohort(f.scope)).filter(r=>(!f.id||f.id===r.segment_id)&&(!f.industry||f.industry===r.segment_name)),f);
}
export function getSegmentById(id:string,scope:Scope) {
  const result=getReverseICP({id:EntityIdSchema.parse(id),scope})[0];
  if(!result) throw new MissingRecord("Unknown commercial segment");
  return result;
}
export function getNegativeICP(input:Filters={}) {
  const f=filters(input);
  const rows=f.id?[factsFor(f.id,f.scope)]:cohort(f.scope);
  return page(rows.filter(r=>!f.industry||r.industry===f.industry).map(negativeICP)
    .filter(r=>r.findings.length||r.classification!=="INSUFFICIENT_EVIDENCE"),f);
}
export function getSuccessPatterns(input:Filters={}) {
  const f=filters(input);
  return page(successPatterns(cohort(f.scope).filter(r=>!f.industry||r.industry===f.industry))
    .filter(p=>!f.id||f.id===p.pattern_id),f);
}
export function accountReview(id:string,scope:Scope) {
  const f=factsFor(id,scope);
  return {value:assessValue(f),matrix:valueMatrix(f),time_to_value:timeToValue(f),diagnosis:negativeICP(f),
    contribution:f.contribution,contribution_basis:scope==="preview_v2"?"preview_two_cost":"full_statement",
    currency:f.currency,period:f.period,revenue_basis:f.customer_status==="cancelled"?"historical":"statement_period"};
}
