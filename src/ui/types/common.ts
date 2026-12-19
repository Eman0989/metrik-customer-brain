import { z } from "zod";

export const EntityIdSchema = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/);
export type EntityId = z.infer<typeof EntityIdSchema>;

export const IsoDateTimeSchema = z.iso.datetime({ offset: true });
export type IsoDateTime = z.infer<typeof IsoDateTimeSchema>;

export const DateOrTimeSchema = z.union([z.iso.date(), IsoDateTimeSchema]);
export type DateOrTime = z.infer<typeof DateOrTimeSchema>;

export const CurrencySchema = z.string().regex(/^[A-Z]{3}$/);
export type Currency = z.infer<typeof CurrencySchema>;

export const MinorUnitsSchema = z.int();
export type MinorUnits = z.infer<typeof MinorUnitsSchema>;

export const MoneySchema = z.strictObject({
  amount_minor: MinorUnitsSchema,
  currency: CurrencySchema,
});
export type Money = z.infer<typeof MoneySchema>;

export const PercentageSchema = z.number().min(0).max(100);
export type Percentage = z.infer<typeof PercentageSchema>;

export const ConfidenceSchema = z.number().min(0).max(1);
export type Confidence = z.infer<typeof ConfidenceSchema>;

export const IdListSchema = z.array(EntityIdSchema).refine(
  ids => new Set(ids).size === ids.length, "Duplicate identifier"
);
export type IdList = z.infer<typeof IdListSchema>;

export const EvidenceIdsSchema = IdListSchema;
export type EvidenceIds = z.infer<typeof EvidenceIdsSchema>;

export const TimestampsSchema = z.strictObject({
  created_at: IsoDateTimeSchema,
  updated_at: IsoDateTimeSchema,
}).refine(v => Date.parse(v.created_at) <= Date.parse(v.updated_at), "Update precedes creation");
export type Timestamps = z.infer<typeof TimestampsSchema>;

export const SchemaVersionSchema = z.literal("1.0.0");
export type SchemaVersion = z.infer<typeof SchemaVersionSchema>;

export const DataOriginSchema = z.enum(["public_research", "internal_telemetry", "customer_reported", "synthetic", "derived"]);
export type DataOrigin = z.infer<typeof DataOriginSchema>;

export const ClaimStatusSchema = z.enum(["observed", "reported", "inferred", "hypothetical", "unknown"]);
export type ClaimStatus = z.infer<typeof ClaimStatusSchema>;

export const TextSchema = z.string().trim().min(1);
export type Text = z.infer<typeof TextSchema>;

export const LabelsSchema = z.array(TextSchema);
export type Labels = z.infer<typeof LabelsSchema>;

export const CountSchema = z.int().nonnegative();
export type Count = z.infer<typeof CountSchema>;

export const PeriodSchema = z.strictObject({
  period_start: IsoDateTimeSchema,
  period_end: IsoDateTimeSchema,
}).refine(v => Date.parse(v.period_start) < Date.parse(v.period_end), "Invalid period");
export type Period = z.infer<typeof PeriodSchema>;

export const LevelSchema = z.enum(["low", "medium", "high", "critical"]);
export type Level = z.infer<typeof LevelSchema>;

export const ApprovalStatusSchema = z.enum(["pending", "approved", "rejected", "not_required"]);
export type ApprovalStatus = z.infer<typeof ApprovalStatusSchema>;

export const MetricsSchema = z.record(z.string().regex(/^[a-z][a-z0-9_]*$/), z.union([
  z.number(), MoneySchema, z.boolean(), TextSchema, z.null(),
]));
export type Metrics = z.infer<typeof MetricsSchema>;
