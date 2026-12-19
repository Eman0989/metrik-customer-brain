import { z } from "zod";
import {
  ConfidenceSchema,
  CountSchema,
  EntityIdSchema,
  EvidenceIdsSchema,
  IdListSchema,
  LabelsSchema,
  MoneySchema,
  PercentageSchema,
  TextSchema,
} from "./common";

export const SegmentTypeSchema = z.enum([
  "reverse_icp", "negative_icp", "success_pattern", "at_risk", "expansion_candidate", "recovery_candidate", "customer_champion"
]);
export type SegmentType = z.infer<typeof SegmentTypeSchema>;

export const SegmentSchema = z.strictObject({
  segment_id: EntityIdSchema,
  segment_name: TextSchema,
  segment_type: SegmentTypeSchema,
  description: TextSchema,
  customer_ids: IdListSchema,
  characteristics: LabelsSchema.nullable(),
  sample_size: CountSchema.nullable(),
  average_revenue: MoneySchema.nullable(),
  average_contribution_margin: z.number().nullable(),
  retention_rate: PercentageSchema.nullable(),
  common_workflows: LabelsSchema.nullable(),
  common_integrations: LabelsSchema.nullable(),
  common_pain_points: LabelsSchema.nullable(),
  evidence_ids: EvidenceIdsSchema,
  limitations: LabelsSchema.nullable(),
  confidence: ConfidenceSchema.nullable(),
});
export type Segment = z.infer<typeof SegmentSchema>;
