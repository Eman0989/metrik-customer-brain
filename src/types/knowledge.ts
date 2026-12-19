import { z } from "zod";
import {
  ClaimStatusSchema,
  ConfidenceSchema,
  EntityIdSchema,
  EvidenceIdsSchema,
  IsoDateTimeSchema,
  TextSchema,
} from "./common";

export const NodeTypeSchema = z.enum([
  "customer", "company", "complaint", "feature", "integration", "success_pattern", "churn_signal", "use_case", "segment", "prospect", "employee", "intervention", "source", "evidence", "outcome", "value_indicator", "recommendation", "retention_pattern", "workflow"
]);
export type NodeType = z.infer<typeof NodeTypeSchema>;

export const RelativeFilePathSchema = z.string().regex(/^(?!.*(?:^|\/)\.{1,2}(?:\/|$))[\w.-]+(?:\/[\w.-]+)*$/);
export type RelativeFilePath = z.infer<typeof RelativeFilePathSchema>;

export const KnowledgeNodeSchema = z.strictObject({
  node_id: EntityIdSchema,
  node_type: NodeTypeSchema,
  label: TextSchema,
  summary: TextSchema.nullable(),
  relative_file_path: RelativeFilePathSchema,
  evidence_ids: EvidenceIdsSchema,
  updated_at: IsoDateTimeSchema,
});
export type KnowledgeNode = z.infer<typeof KnowledgeNodeSchema>;

export const KnowledgeEdgeSchema = z.strictObject({
  edge_id: EntityIdSchema,
  source_node_id: EntityIdSchema,
  target_node_id: EntityIdSchema,
  relationship_type: TextSchema,
  confidence: ConfidenceSchema.nullable(),
  claim_status: ClaimStatusSchema,
  evidence_ids: EvidenceIdsSchema,
});
export type KnowledgeEdge = z.infer<typeof KnowledgeEdgeSchema>;
