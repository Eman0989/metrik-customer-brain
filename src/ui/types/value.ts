import {z} from "zod";
import {EntityIdSchema as id, IdListSchema as ids, LabelsSchema as list, TextSchema as text,
  CountSchema as count, IsoDateTimeSchema, MetricsSchema, MinorUnitsSchema} from "./common";
import {CustomerStatusSchema} from "./customer";

export const ScopeSchema=z.enum(["public_research","synthetic","preview_v2","internal_telemetry"]);
export type Scope=z.infer<typeof ScopeSchema>;
const number=z.number().nullable();
const optionalNumber=number.default(null);
const optionalText=text.nullable().default(null);
const labels=list.default([]);
export const FactsSchema=z.object({
  customer_id:id,dataset_scope:ScopeSchema.exclude(["public_research"]),customer_status:CustomerStatusSchema.default("unknown"),
  industry:optionalText,company_size:optionalText,plan:optionalText,channel:optionalText,
  workflows:list.nullable().default(null),integrations:list.nullable().default(null),departments:labels,
  use_cases:labels,objectives:labels,achieved:labels,unmet:labels,verified_outcomes:labels,
  reports:labels,complaints:labels,blockers:labels,completed:labels,
  consumption_rate:optionalNumber,adoption_rate:optionalNumber,task_success_rate:optionalNumber,
  failure_rate:optionalNumber,retry_rate:optionalNumber,abandonment_rate:optionalNumber,acceptance:optionalNumber,
  attempts:count.nullable().default(null),outputs:count.nullable().default(null),
  period:optionalText,usage_period:optionalText,currency:optionalText,
  subscription_revenue:MinorUnitsSchema.nullable().default(null),revenue:MinorUnitsSchema.nullable().default(null),contribution:MinorUnitsSchema.nullable().default(null),
  infrastructure:optionalNumber,support:optionalNumber,pricing_mismatch:z.boolean().default(false),
  fit_confirmed:z.boolean().default(false),incomplete_onboarding:z.boolean().default(false),
  persistent_failures:z.boolean().default(false),evidence_ids:ids.default([]),measurement_ids:ids.default([]),
  signup:IsoDateTimeSchema.nullable().default(null),
  events:z.array(z.object({timestamp:IsoDateTimeSchema,event_type:text,claim_status:text})).default([]),
  observation_end:IsoDateTimeSchema.nullable().default(null),
});
export type Facts=z.infer<typeof FactsSchema>;
export const ValueSchema=z.strictObject({
  customer_id:id,dataset_scope:ScopeSchema,
  value_classification:z.enum(["HIGH_VALUE","MODERATE_VALUE","LOW_VALUE","MIXED_VALUE","INSUFFICIENT_EVIDENCE"]),
  value_evidence_type:z.enum(["MEASURED_VALUE","REPORTED_VALUE","INFERRED_VALUE","UNKNOWN_VALUE"]),
  positive_indicators:list,negative_indicators:list,achieved_objectives:list,unmet_objectives:list,
  supporting_evidence_ids:ids,supporting_measurements:MetricsSchema,measurement_ids:ids,
  missing_information:list,confidence:z.enum(["limited","direct","unknown"]),explanation:text,limitations:list,
});
export type Value=z.infer<typeof ValueSchema>;
export const MatrixSchema=z.object({
  classification:z.enum(["LOW_USAGE_HIGH_VALUE","LOW_USAGE_LOW_VALUE","HIGH_USAGE_HIGH_VALUE",
    "HIGH_USAGE_LOW_VALUE","MODERATE_OR_MIXED","INSUFFICIENT_EVIDENCE"]),
  consumption_rate:number,interpretation:text,
});
export type Matrix=z.infer<typeof MatrixSchema>;
export const PatternSchema=z.object({
  pattern_id:id,title:text,category:text,direction:z.enum(["stay","leave"]),description:text,
  supporting_evidence_ids:ids,contradicting_evidence_ids:ids,unique_source_count:count,evidence_count:count,
  evidence_origin:z.literal("public_research"),applicable_customer_characteristics:list,
  possible_business_implication:text,recommended_investigation:text,limitations:list,source_urls:list,
});
export type Pattern=z.infer<typeof PatternSchema>;
export const UseCaseSchema=z.object({
  use_case_id:id,title:text,plain_language_description:text,applicable_industries:list,applicable_departments:list,
  business_problem:text,suggested_workflow:text,implementation_steps:list,required_integrations:list,
  expected_business_outcome:text,reported_business_outcome:text,success_measurement:text,supporting_evidence_ids:ids,
  source_urls:list,evidence_type:text,limitations:list,evidence_origin:z.literal("public_research"),
});
export type UseCase=z.infer<typeof UseCaseSchema>;
export const WorkflowSchema=z.object({
  use_case_id:id,recommended_workflow:text,why_it_fits:text,prerequisites:list,first_practical_step:text,
  success_measurement:text,supporting_evidence_ids:ids,source_urls:list,limitations:list,
  evidence_origin:z.literal("public_research"),dataset_scope:ScopeSchema,claim_status:z.literal("hypothetical"),
});
export type Workflow=z.infer<typeof WorkflowSchema>;
export const TimeSchema=z.object({
  first_successful_task_days:number,first_accepted_output_days:number,first_recurring_workflow_days:number,
  first_verified_outcome_days:number,limitations:list,
});
export const NegativeSchema=z.object({
  customer_id:id,dataset_scope:ScopeSchema,classification:z.enum(["CUSTOMER_FIT_PROBLEM","PRODUCT_FRICTION",
    "PRICING_MISMATCH","ONBOARDING_PROBLEM","COST_STRUCTURE_PROBLEM","INSUFFICIENT_EVIDENCE"]),
  findings:list,investigation:text,corrective_actions:list,evidence_ids:ids,limitations:list,
});
export const SuccessSchema=z.object({
  pattern_id:id,pattern_name:text,behaviour:text,dataset_scope:ScopeSchema,eligible_sample_size:count,
  successful_group_size:count,comparison_group_size:count,supporting_customer_count:count,
  observed_frequency:number,comparison_frequency:number,percentage_point_difference:number,
  supporting_evidence_ids:ids,example_customer_ids:ids,applicability:text,limitations:list,
});
