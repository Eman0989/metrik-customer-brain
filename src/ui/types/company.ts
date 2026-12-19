import { z } from "zod";
import {
  DataOriginSchema,
  EntityIdSchema,
  EvidenceIdsSchema,
  LabelsSchema,
  TextSchema,
} from "./common";

export const CompanySchema = z.strictObject({
  company_id: EntityIdSchema,
  name: TextSchema.nullable(),
  domain: z.hostname().nullable(),
  industry: TextSchema.nullable(),
  company_size: TextSchema.nullable(),
  country: TextSchema.nullable(),
  business_model: TextSchema.nullable(),
  products: LabelsSchema.nullable(),
  integrations: LabelsSchema.nullable(),
  pricing_model: TextSchema.nullable(),
  evidence_ids: EvidenceIdsSchema,
  data_origin: DataOriginSchema,
});
export type Company = z.infer<typeof CompanySchema>;
