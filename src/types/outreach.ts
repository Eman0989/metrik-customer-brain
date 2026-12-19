import { z } from "zod";
import {
  ApprovalStatusSchema,
  EntityIdSchema,
  EvidenceIdsSchema,
  IsoDateTimeSchema,
  TextSchema,
} from "./common";

export const DeliveryStatusSchema = z.enum([
  "draft", "queued", "sent", "delivered", "failed", "cancelled"
]);
export type DeliveryStatus = z.infer<typeof DeliveryStatusSchema>;

export const ResponseStatusSchema = z.enum([
  "unknown", "no_response", "replied", "declined"
]);
export type ResponseStatus = z.infer<typeof ResponseStatusSchema>;

export const OutreachSchema = z.strictObject({
  outreach_id: EntityIdSchema,
  prospect_id: EntityIdSchema,
  employee_id: EntityIdSchema,
  recommendation_id: EntityIdSchema,
  channel: TextSchema,
  message: TextSchema,
  personalisation_reason: TextSchema.nullable(),
  evidence_ids: EvidenceIdsSchema,
  approval_status: ApprovalStatusSchema,
  delivery_status: DeliveryStatusSchema,
  created_at: IsoDateTimeSchema,
  sent_at: IsoDateTimeSchema.nullable(),
  response_status: ResponseStatusSchema,
});
export type Outreach = z.infer<typeof OutreachSchema>;
