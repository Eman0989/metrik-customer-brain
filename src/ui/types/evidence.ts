import { PublicationDateSchema } from "./source";
import { z } from "zod";
import {
  ClaimStatusSchema,
  DataOriginSchema,
  EntityIdSchema,
  IdListSchema,
  IsoDateTimeSchema,
  LabelsSchema,
  TextSchema,
} from "./common";

export const SentimentSchema = z.enum([
  "positive", "negative", "neutral", "mixed", "unknown"
]);
export type Sentiment = z.infer<typeof SentimentSchema>;

export const EvidenceQualitySchema = z.enum([
  "low", "medium", "high"
]);
export type EvidenceQuality = z.infer<typeof EvidenceQualitySchema>;

export const EvidenceSchema = z.strictObject({
  evidence_id: EntityIdSchema,
  source_id: EntityIdSchema,
  customer_id: EntityIdSchema.nullable(),
  claim: TextSchema,
  supporting_excerpt: TextSchema.nullable(),
  claim_status: ClaimStatusSchema,
  sentiment: SentimentSchema,
  topic_tags: LabelsSchema,
  evidence_quality: EvidenceQualitySchema.nullable(),
  observed_at: IsoDateTimeSchema.nullable(),
  extracted_at: IsoDateTimeSchema.nullable(),
  research: z.strictObject({
    source_url: z.httpUrl(),
    publication_date: PublicationDateSchema.nullable(),
    retrieval_date: z.iso.date(),
    evidence_type: TextSchema,
    source_locator: TextSchema,
    conflict_group: TextSchema.nullable(),
    review_reference: TextSchema.nullable(),
    confirmed_churn: z.null(),
    synthetic: z.literal(false),
  }).optional(),
  contradicting_evidence_ids: IdListSchema,
  data_origin: DataOriginSchema,
}).refine(v => v.research ? v.data_origin === "public_research" : v.extracted_at !== null,
  "Missing extraction time or inconsistent research origin"
).refine(v => !v.contradicting_evidence_ids.includes(v.evidence_id), "Self contradiction");
export type Evidence = z.infer<typeof EvidenceSchema>;
