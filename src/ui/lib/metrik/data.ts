import "server-only";
import { cache } from "react";
import snapshot from "../../../../data/metrik-intelligence-v3.json";
import legacy from "../../../../data/metrik-demo.json";
import type { Envelope } from "./types";
export const getMetrikData = cache(async function getMetrikData() {
  const url = process.env.METRIK_DATA_URL;
  let envelope: Envelope;
  if (url) {
    const scopedUrl = new URL(url);
    scopedUrl.searchParams.set("dataset_scope", "preview_v2");
    const response = await fetch(scopedUrl, { next: { revalidate: 60 } });
    if (!response.ok) throw new Error("Unable to load Metrik data.");
    envelope = await response.json() as Envelope;
    if (envelope.success && envelope.meta?.dataset_scope !== "preview_v2") throw new Error("Unexpected Metrik dataset scope.");
  } else {
    envelope = snapshot.success && snapshot.data.part5 ? snapshot : legacy;
  }
  if (!envelope.success || !envelope.data) throw new Error(envelope.error?.message ?? "Metrik data is unavailable.");
  return { data: envelope.data, meta: envelope.meta };
});