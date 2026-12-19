import { z } from "zod";
import {
  DataOriginSchema,
  DateOrTimeSchema,
  EntityIdSchema,
  EvidenceIdsSchema,
  LabelsSchema,
  TextSchema,
  TimestampsSchema,
} from "./common";

export const CustomerStatusSchema = z.enum([
  "trial", "active", "paused", "cancelled", "reactivated", "unknown"
]);
export type CustomerStatus = z.infer<typeof CustomerStatusSchema>;

export const CustomerSchema = TimestampsSchema.safeExtend({
  customer_id: EntityIdSchema,
  company_id: EntityIdSchema.nullable(),
  display_name: TextSchema.nullable(),
  customer_type: TextSchema.nullable(),
  industry: TextSchema.nullable(),
  company_size: TextSchema.nullable(),
  country: TextSchema.nullable(),
  acquisition_channel: TextSchema.nullable(),
  subscription_plan: TextSchema.nullable(),
  customer_status: CustomerStatusSchema,
  signup_date: DateOrTimeSchema.nullable(),
  cancellation_date: DateOrTimeSchema.nullable(),
  reported_cancellation_reason: TextSchema.nullable(),
  primary_use_cases: LabelsSchema.nullable(),
  evidence_ids: EvidenceIdsSchema,
  data_origin: DataOriginSchema,
});
export type Customer = z.infer<typeof CustomerSchema>;
