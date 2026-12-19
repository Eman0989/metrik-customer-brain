# METRIK architecture

Part 3 implements offline evidence ingestion and the read-only evidence route. See [Customer Brain](customer-brain.md) for storage and retrieval. Part 4 adds customer memory, public research themes and deterministic synthetic account decisions. See [frontend integration](part4-frontend-integration.md).

## Ingestion and storage

Server-side adapters in `src/lib/integrations` will isolate external systems. Ingestion in `src/lib/data` will pass untrusted records through Zod schemas in `src/lib/validation` before making them available to other modules. Keep raw inputs separate from processed records and synthetic test material. The local data directories are for development. Hosted routes must not rely on durable local filesystem writes.

## Deterministic intelligence

`src/lib/intelligence` will coordinate profitability, segmentation, matching and simulation modules. Each should accept validated inputs and explicit parameters and return reproducible results without model calls or UI dependencies. Unit tests should cover these contracts.

## AI reasoning

`src/lib/agents` will interpret validated evidence and deterministic results. `src/lib/memory` will isolate customer context and its provenance. Keep generated interpretations distinguishable from measured facts. Provider access belongs in server-side integrations.

## API routes

Handlers under `src/app/api` will authorize requests, validate inputs, call the appropriate modules and return browser-safe responses. Test these boundaries in integration tests. Keep credentials and internal records out of response bodies, logs and client props.

## Presentation

App Router pages and reusable components will present data through shared types. Client components must only consume public configuration and approved response fields. Keep calculations and model access on the server.
