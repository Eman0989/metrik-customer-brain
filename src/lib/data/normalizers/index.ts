import { EntityIdSchema } from "../../../types/common";
import { hash } from "../../knowledge/filesystem";

export const normalize = (s: string) => s.normalize("NFKC").toLowerCase().trim().replace(/\s+/gu, " ");
export const tokens = (s: string) => [...new Set(normalize(s).match(/[\p{L}\p{N}]+/gu) ?? [])];

export function identifier(kind: string, value: unknown) {
  if (typeof value === "number" && Number.isSafeInteger(value)) return kind + "_" + hash("number:" + value);
  if (typeof value !== "string" || !value.trim() || EntityIdSchema.safeParse(value).success) return value;
  return kind + "_" + hash(value);
}

export function canonicalUrl(value: string) {
  const url = new URL(value);
  url.hash = "";
  for (const key of [...url.searchParams.keys()]) {
    if (/^(utm_|fbclid$|gclid$)/i.test(key)) url.searchParams.delete(key);
  }
  url.searchParams.sort();
  url.pathname = url.pathname.replace(/\/+$/, "") || "/";
  return url.href;
}
