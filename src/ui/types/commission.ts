import { z } from "zod";
import {
  CurrencySchema,
  DateOrTimeSchema,
  EntityIdSchema,
  MinorUnitsSchema,
} from "./common";

export const CommissionStatusSchema = z.enum([
  "pending", "approved", "paid", "rejected", "reversed"
]);
export type CommissionStatus = z.infer<typeof CommissionStatusSchema>;

export const CommissionSchema = z.strictObject({
  commission_id: EntityIdSchema,
  employee_id: EntityIdSchema,
  prospect_id: EntityIdSchema,
  attributed_revenue: MinorUnitsSchema.nullable(),
  commission_amount: MinorUnitsSchema.nullable(),
  currency: CurrencySchema,
  commission_status: CommissionStatusSchema,
  attribution_date: DateOrTimeSchema.nullable(),
});
export type Commission = z.infer<typeof CommissionSchema>;
