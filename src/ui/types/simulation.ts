import { z } from "zod";
import {
  EntityIdSchema,
  IsoDateTimeSchema,
  LabelsSchema,
  MetricsSchema,
  TextSchema,
} from "./common";

export const SimulationSchema = z.strictObject({
  simulation_id: EntityIdSchema,
  customer_id: EntityIdSchema,
  scenario_name: TextSchema,
  baseline: MetricsSchema,
  assumptions: LabelsSchema,
  modified_inputs: MetricsSchema,
  projected_metrics: MetricsSchema,
  recommendation: TextSchema.nullable(),
  limitations: LabelsSchema,
  created_at: IsoDateTimeSchema,
  claim_status: z.literal("hypothetical"),
});
export type Simulation = z.infer<typeof SimulationSchema>;
