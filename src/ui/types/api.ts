import { ScopeSchema } from "./value";
import { AnalysisSchema, ResearchGroupSchema } from "./intelligence";
import { z } from "zod";
import { CountSchema, DataOriginSchema, EntityIdSchema, IdListSchema, SchemaVersionSchema, TextSchema } from "./common";
import { CompanySchema } from "./company";
import { CustomerSchema, CustomerStatusSchema } from "./customer";
import { DiscoverySchema } from "./discovery";
import { UsageSnapshotSchema } from "./usage";
import { ProfitabilitySchema } from "./profitability";
import { MemoryEventSchema } from "./memory";
import { EvidenceSchema, SentimentSchema } from "./evidence";
import { SignalSchema, SignalCategorySchema } from "./signal";
import { SegmentSchema, SegmentTypeSchema } from "./segment";
import { KnowledgeNodeSchema, KnowledgeEdgeSchema } from "./knowledge";
import { SourceSchema } from "./source";
import { EmployeeSchema } from "./employee";
import { ProspectSchema, ContactStatusSchema } from "./prospect";
import { RecommendationSchema, ActionSchema } from "./recommendation";
import { SimulationSchema } from "./simulation";
import { OutreachSchema } from "./outreach";

export const ApiErrorSchema = z.strictObject({
  code: z.enum(["invalid_request", "unauthorized", "forbidden", "not_found", "conflict", "internal_error"]),
  message: TextSchema,
  field: TextSchema.optional(),
});
export type ApiError = z.infer<typeof ApiErrorSchema>;

export const PageSchema = z.strictObject({
  page: z.int().positive(),
  page_size: z.int().min(1).max(100),
});
export type Page = z.infer<typeof PageSchema>;

export const ApiMetaSchema = z.strictObject({
  dataset_scope: ScopeSchema.optional(),
  schema_version: SchemaVersionSchema,
  data_origins: z.array(DataOriginSchema).min(1),
  source_ids: IdListSchema,
  pagination: PageSchema.extend({ total: CountSchema }).nullable(),
});
export type ApiMeta = z.infer<typeof ApiMetaSchema>;

export const ApiFailureSchema = z.strictObject({
  success: z.literal(false), data: z.null(), error: ApiErrorSchema, meta: ApiMetaSchema,
});
export type ApiFailure = z.infer<typeof ApiFailureSchema>;


export function ApiResponseSchema<T extends z.ZodType>(payload: T, paged = false) {
  return z.discriminatedUnion("success", [
    z.strictObject({
      success: z.literal(true), data: payload, error: z.null(),
      meta: ApiMetaSchema.extend({
        pagination: paged ? ApiMetaSchema.shape.pagination.unwrap() : z.null(),
      }),
    }),
    ApiFailureSchema,
  ]);
}

const scope = {data_origin:DataOriginSchema.optional()};
const listQuery = <const S extends [string, ...string[]], F extends z.ZodRawShape>(
  fields: S, filters: F,
) => PageSchema.partial().extend({
  ...scope,
  sort_by: z.enum(fields).optional(),
  sort_order: z.enum(["asc", "desc"]).optional(),
  filters: z.strictObject(filters).partial().optional(),
});

export const OverviewRequestSchema = z.strictObject(scope);
export type OverviewRequest = z.infer<typeof OverviewRequestSchema>;

export const OverviewResponseSchema = ApiResponseSchema(z.strictObject({ customer_count: CountSchema.nullable(), prospect_count: CountSchema.nullable(), signal_count: CountSchema.nullable() }));
export type OverviewResponse = z.infer<typeof OverviewResponseSchema>;

export const CustomersRequestSchema = listQuery(
  ["customer_id","display_name","signup_date"], { customer_status: CustomerStatusSchema, industry: TextSchema },
);
export type CustomersRequest = z.infer<typeof CustomersRequestSchema>;

export const CustomersResponseSchema = ApiResponseSchema(z.array(CustomerSchema), true);
export type CustomersResponse = z.infer<typeof CustomersResponseSchema>;

export const CustomerDetailRequestSchema = z.strictObject({ ...scope, id: EntityIdSchema });
export type CustomerDetailRequest = z.infer<typeof CustomerDetailRequestSchema>;

export const CustomerDetailResponseSchema = ApiResponseSchema(z.strictObject({
  customer: CustomerSchema, company: CompanySchema.nullable(),
  discovery: z.array(DiscoverySchema), usage: z.array(UsageSnapshotSchema),
  profitability: z.array(ProfitabilitySchema),
  analysis: AnalysisSchema.optional(),
}));
export type CustomerDetailResponse = z.infer<typeof CustomerDetailResponseSchema>;

export const CustomerMemoryRequestSchema = listQuery(
  ["timestamp","event_id"], { event_type: TextSchema },
).extend({ id: EntityIdSchema });
export type CustomerMemoryRequest = z.infer<typeof CustomerMemoryRequestSchema>;

export const CustomerMemoryResponseSchema = ApiResponseSchema(z.array(MemoryEventSchema), true);
export type CustomerMemoryResponse = z.infer<typeof CustomerMemoryResponseSchema>;

export const EvidenceRequestSchema = listQuery(
  ["extracted_at","observed_at"], { customer_id: EntityIdSchema, source_id: EntityIdSchema, sentiment: SentimentSchema, topic: TextSchema, data_origin: DataOriginSchema, q: TextSchema },
);
export type EvidenceRequest = z.infer<typeof EvidenceRequestSchema>;

export const EvidenceResponseSchema = ApiResponseSchema(z.array(EvidenceSchema), true);
export type EvidenceResponse = z.infer<typeof EvidenceResponseSchema>;

export const SignalsRequestSchema = listQuery(
  ["detected_at","confidence"], { customer_id: EntityIdSchema, prospect_id: EntityIdSchema, signal_category: SignalCategorySchema },
);
export type SignalsRequest = z.infer<typeof SignalsRequestSchema>;

export const SignalsResponseSchema = ApiResponseSchema(z.array(SignalSchema), true);
export type SignalsResponse = z.infer<typeof SignalsResponseSchema>;

export const SegmentsRequestSchema = listQuery(
  ["segment_name","sample_size"], { segment_type: SegmentTypeSchema },
);
export type SegmentsRequest = z.infer<typeof SegmentsRequestSchema>;

export const SegmentsResponseSchema = ApiResponseSchema(z.array(SegmentSchema), true);
export type SegmentsResponse = z.infer<typeof SegmentsResponseSchema>;

export const IntelligenceRequestSchema = z.strictObject(scope);
export type IntelligenceRequest = z.infer<typeof IntelligenceRequestSchema>;

export const IntelligenceResponseSchema = ApiResponseSchema(z.strictObject({ nodes: z.array(KnowledgeNodeSchema), edges: z.array(KnowledgeEdgeSchema), sources: z.array(SourceSchema), groups: ResearchGroupSchema.array().optional(), reported_companies: CompanySchema.array().optional() }));
export type IntelligenceResponse = z.infer<typeof IntelligenceResponseSchema>;

export const EmployeesRequestSchema = listQuery(
  ["display_name","employee_id"], { department: TextSchema },
);
export type EmployeesRequest = z.infer<typeof EmployeesRequestSchema>;

export const EmployeesResponseSchema = ApiResponseSchema(z.array(EmployeeSchema), true);
export type EmployeesResponse = z.infer<typeof EmployeesResponseSchema>;

export const ProspectsRequestSchema = listQuery(
  ["display_name","prospect_id"], { company_id: EntityIdSchema, contact_status: ContactStatusSchema },
);
export type ProspectsRequest = z.infer<typeof ProspectsRequestSchema>;

export const ProspectsResponseSchema = ApiResponseSchema(z.array(ProspectSchema), true);
export type ProspectsResponse = z.infer<typeof ProspectsResponseSchema>;

export const RecommendationsRequestSchema = listQuery(
  ["created_at","confidence"], { customer_id: EntityIdSchema, prospect_id: EntityIdSchema, action: ActionSchema },
);
export type RecommendationsRequest = z.infer<typeof RecommendationsRequestSchema>;

export const RecommendationsResponseSchema = ApiResponseSchema(z.array(RecommendationSchema), true);
export type RecommendationsResponse = z.infer<typeof RecommendationsResponseSchema>;

export const SimulateRequestSchema = SimulationSchema.pick({ customer_id: true, scenario_name: true, assumptions: true, modified_inputs: true });
export type SimulateRequest = z.infer<typeof SimulateRequestSchema>;

export const SimulateResponseSchema = ApiResponseSchema(SimulationSchema);
export type SimulateResponse = z.infer<typeof SimulateResponseSchema>;

export const GenerateOutreachRequestSchema = OutreachSchema.pick({ prospect_id: true, employee_id: true, recommendation_id: true, channel: true });
export type GenerateOutreachRequest = z.infer<typeof GenerateOutreachRequestSchema>;

export const GenerateOutreachResponseSchema = ApiResponseSchema(OutreachSchema.extend({ delivery_status: z.literal("draft"), sent_at: z.null() }));
export type GenerateOutreachResponse = z.infer<typeof GenerateOutreachResponseSchema>;

export const ApproveOutreachRequestSchema = z.strictObject({ outreach_id: EntityIdSchema });
export type ApproveOutreachRequest = z.infer<typeof ApproveOutreachRequestSchema>;

export const ApproveOutreachResponseSchema = ApiResponseSchema(OutreachSchema.extend({ approval_status: z.literal("approved"), delivery_status: z.literal("draft"), sent_at: z.null() }));
export type ApproveOutreachResponse = z.infer<typeof ApproveOutreachResponseSchema>;


export const ApiContracts = {
  "GET /api/overview": {
    request: OverviewRequestSchema, response: OverviewResponseSchema,
  },
  "GET /api/customers": {
    request: CustomersRequestSchema, response: CustomersResponseSchema,
  },
  "GET /api/customers/[id]": {
    request: CustomerDetailRequestSchema, response: CustomerDetailResponseSchema,
  },
  "GET /api/customers/[id]/memory": {
    request: CustomerMemoryRequestSchema, response: CustomerMemoryResponseSchema,
  },
  "GET /api/evidence": {
    request: EvidenceRequestSchema, response: EvidenceResponseSchema,
  },
  "GET /api/signals": {
    request: SignalsRequestSchema, response: SignalsResponseSchema,
  },
  "GET /api/segments": {
    request: SegmentsRequestSchema, response: SegmentsResponseSchema,
  },
  "GET /api/intelligence": {
    request: IntelligenceRequestSchema, response: IntelligenceResponseSchema,
  },
  "GET /api/employees": {
    request: EmployeesRequestSchema, response: EmployeesResponseSchema,
  },
  "GET /api/prospects": {
    request: ProspectsRequestSchema, response: ProspectsResponseSchema,
  },
  "GET /api/recommendations": {
    request: RecommendationsRequestSchema, response: RecommendationsResponseSchema,
  },
  "POST /api/simulate": {
    request: SimulateRequestSchema, response: SimulateResponseSchema,
  },
  "POST /api/outreach/generate": {
    request: GenerateOutreachRequestSchema, response: GenerateOutreachResponseSchema,
  },
  "POST /api/outreach/approve": {
    request: ApproveOutreachRequestSchema, response: ApproveOutreachResponseSchema,
  },
} as const;
