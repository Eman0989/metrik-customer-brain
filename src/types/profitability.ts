import { z } from "zod";
import {
  CurrencySchema,
  DataOriginSchema,
  EntityIdSchema,
  EvidenceIdsSchema,
  MinorUnitsSchema,
  PeriodSchema,
} from "./common";

export const ProfitabilitySchema = PeriodSchema.safeExtend({
  profitability_id: EntityIdSchema,
  customer_id: EntityIdSchema,
  currency: CurrencySchema.nullable(),
  subscription_revenue: MinorUnitsSchema.nullable(),
  additional_revenue: MinorUnitsSchema.nullable(),
  infrastructure_cost: MinorUnitsSchema.nullable(),
  support_cost: MinorUnitsSchema.nullable(),
  other_variable_cost: MinorUnitsSchema.nullable(),
  contribution_amount: MinorUnitsSchema.nullable(),
  contribution_margin: z.number().nullable(),
  evidence_ids: EvidenceIdsSchema,
  data_origin: DataOriginSchema,
}).refine(v => v.currency !== null || [
  v.subscription_revenue, v.additional_revenue, v.infrastructure_cost,
  v.support_cost, v.other_variable_cost, v.contribution_amount,
].every(amount => amount === null), "Amounts require a currency");
export type Profitability = z.infer<typeof ProfitabilitySchema>;
