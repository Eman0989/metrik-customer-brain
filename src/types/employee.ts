import { z } from "zod";
import {
  EntityIdSchema,
  TextSchema,
} from "./common";

export const EmployeeSchema = z.strictObject({
  employee_id: EntityIdSchema,
  display_name: TextSchema.nullable(),
  department: TextSchema.nullable(),
  role: TextSchema.nullable(),
  network_source: TextSchema.nullable(),
  network_authorised: z.boolean().nullable(),
  active: z.boolean().nullable(),
});
export type Employee = z.infer<typeof EmployeeSchema>;
