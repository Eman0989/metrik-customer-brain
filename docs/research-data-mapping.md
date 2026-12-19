# Research export mapping

The [Viktor Part 1 adapter](viktor-import.md) handles the supplied version 0.1.0 export separately. The supported format below can be produced directly or mapped in `src/lib/data/adapters/index.ts`. Add a reader for a new encoding and an adapter test for any new aliases. Keep canonical Zod schemas and retrieval code shared.

## File formats

Use UTF-8. JSON accepts a single record, an array or an object containing sources, evidence, customers and companies. Singular keys also work. Wrappers named data, export, records and research may nest. A source can own evidence or claims. Nested claims inherit its ID, and a conflicting explicit ID is rejected. An explicit enclosing data_origin can supply omitted origins.

CSV uses headers matching the JSON keys. Use one entity kind per file or a record_type column with source, evidence, customer or company. Blank cells mean unavailable. Lists use pipe-separated values or a JSON array encoded in a quoted cell. Quote commas and embedded newlines according to CSV rules. Markdown accepts fenced json or metrik blocks containing the same JSON shapes. Free prose is never interpreted as an instruction or automatically converted to claims. Use explicit records for prose. Unsupported files or malformed syntax are quarantined.

Here is a minimal synthetic format example for parser testing only.

```json
{
  "data_origin": "synthetic",
  "sources": [{
    "source_id": "src_demo",
    "source_type": "synthetic",
    "title": "Fictional contract examples",
    "retrieval_date": "2026-03-01T00:00:00Z",
    "evidence": [{
      "evidence_id": "ev_2",
      "claim": "Repeated failures consumed most of our credits.",
      "claim_status": "reported",
      "topic_tags": ["technical_friction"],
      "sentiment": "negative",
      "extracted_at": "2026-03-01T00:00:00Z"
    }]
  }]
}
```

## Fields

- Every entity requires an ID and origin. Use source_id, evidence_id, customer_id or company_id. Generic id works when the kind is known. Stable string IDs are preferred. Noncanonical nonblank strings and safe integer IDs receive deterministic kind-prefixed SHA-256 IDs. Use the same input type in references. Missing IDs fail. See mappings.json for original values.
- Source requires source_type, title and retrieval_date. Optional fields are url (HTTP or HTTPS), publication_date, publisher, relevance and limitations (string list). Aliases published_at and retrieved_at are accepted. Preserve the actual retrieval timestamp. A URL may be null.
- Evidence requires source_id, claim and extracted_at. Optional fields are customer_id, supporting_excerpt, observed_at, evidence_quality, claim_status, sentiment, topic_tags (alias topics) and contradicting_evidence_ids. Missing sentiment and claim status become unknown. Missing reference and topic lists become empty. Missing nullable fields remain null. Additional string arrays features, complaint_topics and success_patterns declare graph annotations. Unknown source IDs or customer IDs fail. Do not guess identity.
- Customer requires created_at and updated_at. Customer status defaults to unknown. Supply a matching company record for any company_id. Company descriptive fields are nullable. Both accept evidence_ids. See src/types/customer.ts and company.ts for exact optional properties.
- Dates and enums follow [Part 2 conventions](data-contract.md) and src/types. Use timestamps with zones. Origins are public_research, internal_telemetry, customer_reported, synthetic or derived. Never relabel synthetic records. Do not infer a fact from a complaint, churn from sentiment or costs from pricing.

Part 3 adds evidence to NodeTypeSchema and optional topic, data_origin and q filters to EvidenceRequestSchema. Response bodies are unchanged. Other Part 2 records such as usage, employee connections and recommendations are outside this importer. They remain in the original fixture files. The supplied research tables are verified against their own manifest.
