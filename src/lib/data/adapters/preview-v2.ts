import { z } from "zod";
import {
  CustomerSchema, DiscoverySchema, UsageSnapshotSchema, ProfitabilitySchema, RecommendationSchema,
  EmployeeSchema, ProspectSchema, RelationshipSchema, OutreachSchema, SegmentSchema,
  EntityIdSchema, CountSchema, MinorUnitsSchema, TextSchema, PercentageSchema,
} from "../../../types";
import { taskRatios, usageRatios } from "../../intelligence/ratios";
import { contributionFromTotals, sumMinorUnits } from "../../profitability/contribution";
import { monthlyRevenue } from "../../profitability/recurring";
import { previewCapacity } from "../../simulation/capacity";

export const pillars = {
  EXPAND:"Grow", OPTIMISE:"Protect", RECOVER:"Recover", INVESTIGATE:"Data check",
} as const;

const money = MinorUnitsSchema.nullable();
const usage = z.strictObject(UsageSnapshotSchema.shape).pick({
  customer_id:true,active_users:true,total_credits:true,credits_consumed:true,
  tasks_attempted:true,tasks_successful:true,tasks_failed:true,
}).refine(r => r.tasks_attempted === null ||
  (r.tasks_successful ?? 0)+(r.tasks_failed ?? 0)<=r.tasks_attempted,"Impossible task counts");

const recommendation = z.strictObject(RecommendationSchema.shape).pick({
  customer_id:true,recommendation_id:true,evidence_ids:true,reasoning:true,priority:true,
}).extend({
  customer_id:EntityIdSchema, action:z.enum(["EXPAND","OPTIMISE","RECOVER","INVESTIGATE"]),
  pillar:z.enum(["Grow","Protect","Recover","Data check"]).optional(),
  estimated_impact:money,impact_type:z.enum(["opportunity","risk","unknown"]),
}).refine(r=>r.pillar===undefined || r.pillar===pillars[r.action],"Pillar conflicts with action")
  .transform(r=>({...r,pillar:pillars[r.action]}));

const financial = z.strictObject(ProfitabilitySchema.shape).pick({
  customer_id:true,subscription_revenue:true,infrastructure_cost:true,support_cost:true,contribution_amount:true,
}).extend({currency:z.literal("USD"),additional_revenue:money.optional(),other_variable_cost:money.optional()});

const tables = z.strictObject({
  customers:z.strictObject(CustomerSchema.shape).pick({customer_id:true,display_name:true,industry:true,customer_status:true}).array(),
  discovery:DiscoverySchema.pick({customer_id:true,expected_users:true}).array(),
  usage:usage.array(),profitability:financial.array(),recommendations:recommendation.array(),
  evidence:z.strictObject({customer_id:EntityIdSchema,evidence_id:EntityIdSchema,claim:TextSchema,
    data_origin:z.literal("synthetic")}).array(),
  events:z.strictObject({customer_id:EntityIdSchema,date:z.iso.date(),type:TextSchema,description:TextSchema}).array(),
  segments:SegmentSchema.pick({segment_id:true,segment_name:true,segment_type:true,customer_ids:true,
    sample_size:true,average_contribution_margin:true}).extend({
      margin_sample_size:CountSchema,average_revenue:money,limitations:TextSchema,
    }).refine(s=>s.sample_size===s.customer_ids.length && s.margin_sample_size<=s.customer_ids.length).array(),
  assumptions:z.strictObject({target_adoption_pct:PercentageSchema,credit_reduction_pct:PercentageSchema,
    plan_capacity_multiplier:z.number().nonnegative(),period:z.literal("monthly"),formula:TextSchema}),
  employees:EmployeeSchema.pick({employee_id:true,display_name:true,network_authorised:true}).array(),
  prospects:ProspectSchema.pick({prospect_id:true,display_name:true,industry:true,contact_status:true})
    .extend({company_name:TextSchema}).array(),
  relationships:RelationshipSchema.pick({relationship_id:true,employee_id:true,prospect_id:true,relationship_type:true}).array(),
  outreach:OutreachSchema.pick({outreach_id:true,employee_id:true,prospect_id:true,approval_status:true,
    delivery_status:true,message:true}).array(),
}).superRefine((data,ctx)=>{
  const fail=(message:string)=>ctx.addIssue({code:"custom",message});
  const ids=new Set(data.customers.map(c=>c.customer_id));
  if (ids.size!==data.customers.length) fail("Duplicate customer");
  for (const key of ["discovery","usage","profitability"] as const) {
    const rows=data[key];
    if (rows.length!==ids.size || new Set(rows.map(r=>r.customer_id)).size!==ids.size ||
      rows.some(r=>!ids.has(r.customer_id))) fail("Expected one "+key+" record per customer");
  }
  for (const row of [...data.events,...data.evidence,...data.recommendations])
    if (!ids.has(row.customer_id)) fail("Unknown account reference");
  for (const s of data.segments) if (s.customer_ids.some(id=>!ids.has(id))) fail("Unknown segment member");
  const claims=new Map(data.evidence.map(e=>[e.evidence_id,e.customer_id]));
  if (claims.size!==data.evidence.length) fail("Duplicate evidence");
  for (const rec of data.recommendations)
    if (rec.evidence_ids.some(id=>claims.get(id)!==rec.customer_id)) fail("Unrelated evidence");
});

export const PreviewV2Schema = z.strictObject({
  success:z.literal(true),error:z.null(),data:tables,
  meta:z.strictObject({schema_version:z.literal("0.2-preview"),data_origin:z.literal("synthetic"),
    period:z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),money_unit:z.literal("cents"),currency:z.literal("USD"),
    impact_period:z.literal("monthly"),impact_basis:TextSchema,priority_order:z.enum(["high","medium","low"]).array()}),
});
export type PreviewV2 = z.infer<typeof PreviewV2Schema>;

export function adaptPreviewV2(input:unknown) {
  const preview=PreviewV2Schema.parse(input);
  const {data}=preview;
  const accounts=data.customers.map(customer=>{
    const same=(row:{customer_id:string})=>row.customer_id===customer.customer_id;
    const u=data.usage.find(same)!;
    const d=data.discovery.find(same)!;
    const f=data.profitability.find(same)!;
    const ratios=usageRatios(u.active_users,d.expected_users,u.credits_consumed,u.total_credits);
    // The preview uses a narrower basis than a complete canonical income statement.
    const previewTotals=contributionFromTotals(f.subscription_revenue,sumMinorUnits(f.infrastructure_cost,f.support_cost));
    const fullTotals=contributionFromTotals(sumMinorUnits(f.subscription_revenue,f.additional_revenue),
      sumMinorUnits(f.infrastructure_cost,f.support_cost,f.other_variable_cost));
    return {
      ...customer, ...ratios,...taskRatios(u),
      preview_contribution:previewTotals,
      full_contribution:fullTotals,
      missing_financial_fields:(["subscription_revenue","additional_revenue","infrastructure_cost",
        "support_cost","other_variable_cost"] as const).filter(k=>f[k]==null),
      amount_matches_preview:f.contribution_amount===null || previewTotals.contribution===null
        ? null : f.contribution_amount===previewTotals.contribution,
      revenue_basis:customer.customer_status==="cancelled" ? "last_paid_month" : "statement_period",
      subscription_revenue:f.subscription_revenue,currency:f.currency,
      timeline:data.events.filter(same).sort((a,b)=>a.date.localeCompare(b.date)),
      recommendations:data.recommendations.filter(same),
      projection:previewCapacity(u,d.expected_users,data.assumptions),
    };
  });
  return {preview,accounts,summary:monthlyRevenue(accounts)};
}
