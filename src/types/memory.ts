import { z } from "zod";
import {
  ClaimStatusSchema,
  DataOriginSchema,
  EntityIdSchema,
  EvidenceIdsSchema,
  IdListSchema,
  IsoDateTimeSchema,
  TextSchema,
} from "./common";

export const MemoryEventSchema = z.strictObject({
  event_id: EntityIdSchema,
  customer_id: EntityIdSchema,
  event_type: TextSchema,
  timestamp: IsoDateTimeSchema,
  summary: TextSchema,
  related_entity_ids: IdListSchema,
  evidence_ids: EvidenceIdsSchema,
  claim_status: ClaimStatusSchema,
  data_origin: DataOriginSchema,
});
export type MemoryEvent = z.infer<typeof MemoryEventSchema>;
