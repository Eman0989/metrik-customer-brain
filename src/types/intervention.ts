import { z } from "zod";
import {
  EntityIdSchema,
  EvidenceIdsSchema,
  IsoDateTimeSchema,
  MetricsSchema,
  PeriodSchema,
  TextSchema,
} from "./common";
import { ActionSchema } from "./recommendation";

export const ExecutionStatusSchema = z.enum([
  "pending", "executed", "failed", "cancelled"
]);
export type ExecutionStatus = z.infer<typeof ExecutionStatusSchema>;

export const InterventionSchema = z.strictObject({
  intervention_id: EntityIdSchema,
  recommendation_id: EntityIdSchema,
  action: ActionSchema,
  execution_status: ExecutionStatusSchema,
  executed_at: IsoDateTimeSchema.nullable(),
  baseline_metrics: MetricsSchema.nullable(),
  observed_metrics: MetricsSchema.nullable(),
  measurement_period: PeriodSchema.nullable(),
  outcome: TextSchema.nullable(),
  evidence_ids: EvidenceIdsSchema,
}).refine(v => v.execution_status === "executed"
  ? v.executed_at !== null
  : v.observed_metrics === null && v.outcome === null, "Invalid execution evidence");
export type Intervention = z.infer<typeof InterventionSchema>;
