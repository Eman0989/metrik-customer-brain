import { z } from "zod";
import {
  CountSchema,
  DataOriginSchema,
  DateOrTimeSchema,
  EntityIdSchema,
  EvidenceIdsSchema,
  LabelsSchema,
  TextSchema,
} from "./common";

export const DiscoverySchema = z.strictObject({
  discovery_id: EntityIdSchema,
  customer_id: EntityIdSchema,
  expected_users: CountSchema.nullable(),
  expected_departments: LabelsSchema.nullable(),
  expected_workflows: LabelsSchema.nullable(),
  expected_monthly_usage: z.number().nonnegative().nullable(),
  expected_business_outcomes: LabelsSchema.nullable(),
  purchase_motivation: TextSchema.nullable(),
  original_pain_points: LabelsSchema.nullable(),
  success_criteria: LabelsSchema.nullable(),
  promised_capabilities: LabelsSchema.nullable(),
  contracted_credit_allowance: z.number().nonnegative().nullable(),
  discovery_date: DateOrTimeSchema.nullable(),
  evidence_ids: EvidenceIdsSchema,
  data_origin: DataOriginSchema,
});
export type Discovery = z.infer<typeof DiscoverySchema>;
