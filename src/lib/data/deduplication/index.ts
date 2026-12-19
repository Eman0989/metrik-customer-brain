import type { Entry } from "../adapters";
import { normalize, canonicalUrl, tokens } from "../normalizers";
import { hash } from "../../knowledge/filesystem";

export function fingerprint(entry: Entry) {
  return hash(JSON.stringify([entry.data, entry.tags]));
}

// Candidate pairs are advisory only. No identity or outcome is inferred.
export function review(entries: Entry[]) {
  const flags: { reason: string; ids: string[] }[] = [];
  const urls = new Map<string,string>();
  const polarities = new Map<string,string[]>();
  const exact = new Map<string,string>();
  const terms = new Map<string,string[]>();
  const claims = new Map<string,Set<string>>();
  for (const e of entries) {
    if (e.kind === "source" && e.data.url) {
      const url = canonicalUrl(e.data.url);
      const prior = urls.get(url);
      if (prior) flags.push({ reason: "same_url", ids: [prior,e.id] });
      urls.set(url,e.id);
    }
    if (e.kind !== "evidence") continue;
    const {customer_id, sentiment, topic_tags, data_origin} = e.data;
    if (customer_id && (sentiment === "positive" || sentiment === "negative")) {
      const opposite = sentiment === "positive" ? "negative" : "positive";
      for (const topic of new Set(topic_tags.map(normalize))) {
        const scope = JSON.stringify([customer_id,topic,data_origin]);
        for (const prior of polarities.get(scope + opposite) ?? [])
          flags.push({reason:"opposing_sentiment_review",ids:[prior,e.id]});
        polarities.set(scope + sentiment,[...polarities.get(scope + sentiment) ?? [],e.id]);
      }
    }
    const key = claimKey(e.data.claim);
    const previous = exact.get(key);
    if (previous) flags.push({reason:"same_normalized_text",ids:[previous,e.id]});
    exact.set(key,e.id);
    const words = new Set(tokens(e.data.claim));
    const candidates = new Set([...words].flatMap(w => terms.get(w) ?? []));
    for (const id of candidates) {
      if (id === previous) continue;
      const other = claims.get(id)!;
      const shared = [...words].filter(w => other.has(w)).length;
      if (shared / (words.size + other.size - shared) >= 0.8)
        flags.push({ reason: "similar_claim", ids: [id,e.id] });
    }
    claims.set(e.id,words);
    for (const word of words) terms.set(word, [...terms.get(word) ?? [], e.id]);
  }
  return flags;
}

export const claimKey = (text: string) => hash(normalize(text));
