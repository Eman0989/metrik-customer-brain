import { z } from "zod";
import {
  ApprovalStatusSchema,
  ConfidenceSchema,
  EntityIdSchema,
  EvidenceIdsSchema,
  IdListSchema,
  IsoDateTimeSchema,
  LabelsSchema,
  LevelSchema, MetricsSchema, DataOriginSchema,
  TextSchema,
} from "./common";

export const ActionSchema = z.enum([
  "EXPAND", "RETAIN", "RECOVER", "OPTIMISE", "ONBOARD", "REPLICATE", "INVESTIGATE", "CONTACT", "MONITOR", "DO_NOT_CONTACT"
]);
export type Action = z.infer<typeof ActionSchema>;

export const RecommendationSchema = z.strictObject({
  supporting_metrics: MetricsSchema.optional(),
  measurement_ids: IdListSchema.optional(),
  missing_information: LabelsSchema.optional(),
  data_origin: DataOriginSchema.optional(),
  recommendation_id: EntityIdSchema,
  customer_id: EntityIdSchema.nullable(),
  prospect_id: EntityIdSchema.nullable(),
  assigned_employee_id: EntityIdSchema.nullable(),
  action: ActionSchema,
  priority: LevelSchema,
  reasoning: TextSchema,
  supporting_signal_ids: IdListSchema,
  evidence_ids: EvidenceIdsSchema,
  confidence: ConfidenceSchema.nullable(),
  expected_outcome: TextSchema.nullable(),
  limitations: LabelsSchema.nullable(),
  approval_required: z.boolean(),
  approval_status: ApprovalStatusSchema,
  created_at: IsoDateTimeSchema,
}).refine(v => v.customer_id !== null || v.prospect_id !== null, "Missing recommendation subject");
export type Recommendation = z.infer<typeof RecommendationSchema>;
