import type { Meta } from "./types";
export function formatMoney(amount: number | null | undefined, meta: Meta) {
  if (amount == null || !Number.isFinite(amount) || !meta.currency) return null;
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency: meta.currency }).format(amount / (meta.money_unit === "cents" ? 100 : 1));
  } catch { return null; }
}
export function formatPercent(value: number | null | undefined) {
  return value == null || !Number.isFinite(value) ? null : new Intl.NumberFormat("en-US", { style: "percent", maximumFractionDigits: 1 }).format(value);
}
export function formatNumber(value: number | null | undefined) {
  return value == null || !Number.isFinite(value) ? null : new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 }).format(value);
}
export function formatDate(value: string | null | undefined) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" }).format(date);
}
