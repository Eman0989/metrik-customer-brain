import { z } from "zod";
import { EntityIdSchema as id, IsoDateTimeSchema as iso, TextSchema as text } from "../../types/common";
import { RelationshipTypeSchema } from "../../types/relationship";
// A staging record cannot be used directly as a synthetic Link or grant contact permission.
const Import = z.strictObject({
  employee_id: id,
  authorisation_ref: id,
  connections: z
    .strictObject({
      prospect_id: id,
      relationship_type: RelationshipTypeSchema,
      last_interaction: iso.nullable(),
      context: text.nullable(),
      evidence_id: id,
    })
    .array()
    .max(5000),
});
export function stageConnections(
  input: unknown,
  grant: { employee_id: string; authorisation_ref: string; allowed: boolean },
) {
  const parsed = Import.parse(input);
  if (
    grant.allowed !== true ||
    grant.employee_id !== parsed.employee_id ||
    grant.authorisation_ref !== parsed.authorisation_ref
  )
    throw Error("Authorisation required");
  const seen = new Set<string>();
  return parsed.connections.map((c) => {
    if (seen.has(c.prospect_id)) throw Error("Duplicate connection");
    seen.add(c.prospect_id);
    return {
      ...c,
      employee_id: parsed.employee_id,
      authorisation_ref: grant.authorisation_ref,
      permitted: null,
      review_required: true,
    };
  });
}
