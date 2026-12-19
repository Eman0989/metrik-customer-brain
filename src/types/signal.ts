import { z } from "zod";
import {
  ClaimStatusSchema,
  ConfidenceSchema,
  DataOriginSchema,
  EntityIdSchema,
  EvidenceIdsSchema,
  IsoDateTimeSchema,
  LevelSchema,
  TextSchema,
} from "./common";

export const SignalCategorySchema = z.enum([
  "adoption", "engagement", "credit_efficiency", "technical_friction", "profitability", "churn", "recovery", "expansion", "customer_success", "buying_intent", "external_company_event", "data_quality"
]);
export type SignalCategory = z.infer<typeof SignalCategorySchema>;

export const SignalSchema = z.strictObject({
  measurement_ids: EvidenceIdsSchema.optional(),
  missing_information: TextSchema.array().optional(),
  limitations: TextSchema.array().optional(),
  signal_id: EntityIdSchema,
  customer_id: EntityIdSchema.nullable(),
  prospect_id: EntityIdSchema.nullable(),
  signal_type: TextSchema,
  signal_category: SignalCategorySchema,
  description: TextSchema,
  severity: LevelSchema.nullable(),
  confidence: ConfidenceSchema.nullable(),
  claim_status: ClaimStatusSchema,
  detected_at: IsoDateTimeSchema,
  expires_at: IsoDateTimeSchema.nullable(),
  evidence_ids: EvidenceIdsSchema,
  data_origin: DataOriginSchema,
}).refine(v => v.customer_id !== null || v.prospect_id !== null, "Missing signal subject");
export type Signal = z.infer<typeof SignalSchema>;
