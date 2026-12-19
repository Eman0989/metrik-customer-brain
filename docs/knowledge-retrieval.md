# Selective retrieval

Import from `@/lib/knowledge/retrieval` in Node server code. Functions are synchronous and read-only. Use createBrain(projectRoot) for an isolated project. The default root is the METRIK working directory.

```ts
import { getManifest, searchEvidence, getEvidenceByTopic } from "@/lib/knowledge/retrieval";

const coverage = getManifest().provenance_counts;
const page = searchEvidence("credits", { data_origin: "synthetic", page: 1, limit: 10 });
const friction = getEvidenceByTopic("technical_friction", { data_origin: "synthetic" });
```

- getSourceById and getEvidenceById return canonical records. IDs address a specific record regardless of origin. Check provenance. Unknown records, invalid IDs and missing documents throw errors.
- getEvidenceByTopic, getEvidenceByCustomer, getEvidenceBySentiment, getEvidenceBySource and getEvidenceByOrigin take a value and optional filters. Search accepts a query and filters. Default origin is public_research. Explicitly select synthetic for the demo. Search intersects whole normalized tokens across claim, excerpt and topic tags. Topic matching uses the normalized complete label.
- Evidence pages return items with evidence and citation, plus page, limit and total. Default page is 1, limit 20, maximum 100. IDs sort ascending by default. Optional sort_by uses observed_at or extracted_at with asc or desc. Missing dates sort first in ascending order. Only the requested page loads content.
- getRelatedEvidence follows explicit contradictions in either direction. getNodeById returns a node. getNeighbors returns adjacent nodes in either direction. getLinkedEvidence returns cited evidence for a node. getNodesByType lists nodes across the snapshot. Graph list functions take optional page and limit. For mixed-origin snapshots inspect linked citations before use.

## HTTP

Only GET /api/evidence is implemented. Use topic, source (or source_id), sentiment, customer_id, data_origin, q (or search or query), page, limit (or page_size), sort_by and sort_order. Bracketed filters are accepted. Duplicate aliases and unknown keys fail with HTTP 400. A missing snapshot returns a generic 500. No match returns a successful empty page. The Part 2 envelope contains canonical claims and meta.source_ids for citations. Response provenance names the selected scope even for empty pages.

Example request `/api/evidence?data_origin=synthetic&topic=technical_friction&page=1&limit=5` returns ev_2 citing src_demo with the supplied fixtures. The default origin selects public research. For direct synthetic ID or graph lookup use createBrain with the demo directory as root. See [Viktor import](viktor-import.md).
