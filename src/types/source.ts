import { z } from "zod";
import {
  DataOriginSchema,
  DateOrTimeSchema,
  EntityIdSchema,
  LabelsSchema,
  TextSchema,
} from "./common";

export const SourceTypeSchema = z.enum([
  "official_documentation", "case_study", "g2", "trustpilot", "producthunt", "reddit", "linkedin", "interview", "news", "sales_transcript", "crm", "billing", "product_telemetry", "support_ticket", "synthetic", "other"
]);
export type SourceType = z.infer<typeof SourceTypeSchema>;

export const PublicationDateSchema = z.union([
  DateOrTimeSchema, z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
]);

export const SourceSchema = z.strictObject({
  source_id: EntityIdSchema,
  source_type: SourceTypeSchema,
  title: TextSchema,
  url: z.httpUrl().nullable(),
  publication_date: PublicationDateSchema.nullable(),
  retrieval_date: DateOrTimeSchema,
  research_source: z.strictObject({
    source_type: TextSchema,
    publication_date_precision: z.enum(["day","month"]).nullable(),
    access_status: TextSchema,
  }).optional(),
  publisher: TextSchema.nullable(),
  relevance: TextSchema.nullable(),
  limitations: LabelsSchema.nullable(),
  data_origin: DataOriginSchema,
});
export type Source = z.infer<typeof SourceSchema>;
