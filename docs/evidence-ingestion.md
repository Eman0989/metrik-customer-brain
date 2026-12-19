# Offline evidence ingestion

Use Node 24 and run `npm ci` in the METRIK directory on a fresh checkout. No credentials or database are needed.

1. Copy the complete desired set of exports into `data/raw/viktor/`, using distinct subdirectories for additional batches. Keep the originals. See [field mapping](research-data-mapping.md).
2. In METRIK run the following commands.

```sh
npm run brain:ingest -- --input "./data/raw/viktor"
npm run brain:validate
npm run brain:index
npm run brain:report
npm run build
```

An absolute directory also works, for example `npm run brain:ingest -- --input "/path/to/complete export"`. The CLI recursively visits non-hidden files in stable order. Symbolic links are refused. Do not mix input with generated output directories. With no --input, the CLI prefers the [nested research bundle](viktor-import.md), then data/raw/viktor, then tests/fixtures. An explicitly empty directory fails.

## Snapshot ownership

Each import replaces the active dataset. Combine batches under the same input directory to retain earlier records. Removed generated entity and node documents move to a local archive. Input files are never edited. Keep originals available for audit. The file hash and parsed candidate records, including unrecognized record fields, are retained in data/processed/viktor/input.json. Mappings and duplicate details sit beside it. Envelope-level metadata and prose remain in original files.

Ingest writes records, indexes, graph and report. Validate reconstructs the expected snapshot from the private processed input and checks document bytes, references, hashes and manifest without writing. Index regenerates from that same input. On a new checkout run ingestion before validation or reindexing. Report reads the published quality summary.

## Quality review

Read `data/quarantine/records.json` for relative filename, one-based candidate number, reason, offending fields or raw row. Row zero represents a whole file that could not be decoded. A malformed file counts as one rejected unit. Fix a working copy and rerun the complete import. A successful command can include quarantined rows, so check the counts. Missing dependencies can invalidate other rows transitively.

IDs are scoped by entity kind. The first valid candidate for an ID wins. Identical canonical repeats count as duplicates. Conflicting later content is quarantined. Different IDs are never merged by text. Normalized URLs ignore fragments, tracking parameters and trailing slashes. Normalized text matches and token-set overlap of at least 80% are review cues only. Opposite sentiments on the same customer and topic are review cues, not proof of contradiction. Declared contradictions retain both claims with bidirectional lookup. No semantic contradiction detector runs.
