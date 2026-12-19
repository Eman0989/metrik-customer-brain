import { z } from "zod";
import { CountSchema, IdListSchema, LabelsSchema, MetricsSchema, TextSchema } from "./common";

export const ResearchGroupSchema = z.strictObject({
  name:TextSchema, claim_status:z.enum(["reported","hypothetical"]),
  evidence_count:CountSchema, unique_source_count:CountSchema,
  positive:CountSchema,negative:CountSchema,mixed:CountSchema,neutral:CountSchema,
  evidence_ids:IdListSchema, source_ids:IdListSchema, source_urls:z.array(z.httpUrl()),
  contradictions:z.array(IdListSchema), conflict_groups:LabelsSchema, limitations:LabelsSchema,
});
export type ResearchGroup = z.infer<typeof ResearchGroupSchema>;
export const AnalysisSchema = z.strictObject({
  metrics:MetricsSchema, projection:z.strictObject({
    claim_status:z.literal("hypothetical"), assumption:TextSchema,
    projected_capacity_percentage:z.number().nullable(),
    projected_full_adoption_consumption:z.number().nullable(),
  }),
  classification:TextSchema, profitability:TextSchema, missing_information:LabelsSchema,
  limitations:LabelsSchema, explanations:LabelsSchema,
});
export type Analysis = z.infer<typeof AnalysisSchema>;
