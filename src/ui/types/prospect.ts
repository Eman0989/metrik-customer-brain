import { z } from "zod";
import {
  DataOriginSchema,
  EntityIdSchema,
  EvidenceIdsSchema,
  IdListSchema,
  LabelsSchema,
  TextSchema,
} from "./common";

export const ContactStatusSchema = z.enum([
  "unknown", "uncontacted", "pending", "contacted", "responded", "do_not_contact"
]);
export type ContactStatus = z.infer<typeof ContactStatusSchema>;

export const ProspectSchema = z.strictObject({
  prospect_id: EntityIdSchema,
  company_id: EntityIdSchema.nullable(),
  display_name: TextSchema.nullable(),
  job_title: TextSchema.nullable(),
  industry: TextSchema.nullable(),
  company_size: TextSchema.nullable(),
  professional_profile_url: z.httpUrl().nullable(),
  relevant_use_cases: LabelsSchema.nullable(),
  external_signal_ids: IdListSchema,
  matched_segment_ids: IdListSchema,
  contact_status: ContactStatusSchema,
  evidence_ids: EvidenceIdsSchema,
  data_origin: DataOriginSchema,
});
export type Prospect = z.infer<typeof ProspectSchema>;
