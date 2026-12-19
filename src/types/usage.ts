import { z } from "zod";
import {
  CountSchema,
  DataOriginSchema,
  EntityIdSchema,
  EvidenceIdsSchema,
  IsoDateTimeSchema,
  LabelsSchema,
  PeriodSchema,
} from "./common";

export const UsageSnapshotSchema = PeriodSchema.safeExtend({
  snapshot_id: EntityIdSchema,
  customer_id: EntityIdSchema,
  active_users: CountSchema.nullable(),
  total_credits: z.number().nonnegative().nullable(),
  credits_consumed: z.number().nonnegative().nullable(),
  task_complexity: LabelsSchema.element.optional(),
  tasks_attempted: CountSchema.nullable(),
  tasks_successful: CountSchema.nullable(),
  tasks_failed: CountSchema.nullable(),
  tasks_abandoned: CountSchema.nullable(),
  tasks_retried: CountSchema.nullable(),
  outputs_generated: CountSchema.nullable(),
  outputs_accepted: CountSchema.nullable(),
  recurring_workflows: LabelsSchema.nullable(),
  connected_integrations: LabelsSchema.nullable(),
  active_departments: LabelsSchema.nullable(),
  support_tickets: CountSchema.nullable(),
  last_activity: IsoDateTimeSchema.nullable(),
  evidence_ids: EvidenceIdsSchema,
  data_origin: DataOriginSchema,
}).refine(v => v.tasks_attempted === null ||
  (v.tasks_successful ?? 0) + (v.tasks_failed ?? 0) + (v.tasks_abandoned ?? 0) <= v.tasks_attempted,
  "Known terminal counts exceed attempts"
).refine(v => v.outputs_generated === null || v.outputs_accepted === null ||
  v.outputs_accepted <= v.outputs_generated, "Accepted outputs exceed generated outputs");
export type UsageSnapshot = z.infer<typeof UsageSnapshotSchema>;
