import { z } from "zod";
import {
  ConfidenceSchema,
  DataOriginSchema,
  EntityIdSchema,
  EvidenceIdsSchema,
  IsoDateTimeSchema,
  TextSchema,
} from "./common";

export const RelationshipTypeSchema = z.enum([
  "former_colleague", "existing_connection", "shared_education", "shared_employer", "mutual_connection", "previous_customer", "other", "unknown"
]);
export type RelationshipType = z.infer<typeof RelationshipTypeSchema>;

export const RelationshipSchema = z.strictObject({
  relationship_id: EntityIdSchema,
  employee_id: EntityIdSchema,
  prospect_id: EntityIdSchema,
  relationship_type: RelationshipTypeSchema,
  relationship_context: TextSchema.nullable(),
  last_interaction: IsoDateTimeSchema.nullable(),
  relationship_strength: ConfidenceSchema.nullable(),
  evidence_ids: EvidenceIdsSchema,
  data_origin: DataOriginSchema,
});
export type Relationship = z.infer<typeof RelationshipSchema>;
