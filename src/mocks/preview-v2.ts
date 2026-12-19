import fixture from "./metrik-demo-v2.json";
import { adaptPreviewV2 } from "../lib/data/adapters/preview-v2";

// Explicit preview entry point. Keep Part 4's knowledge snapshots and policies separate.
export const {preview:metrikDemoV2,accounts:previewAccounts,summary:previewRevenue} = adaptPreviewV2(fixture);
