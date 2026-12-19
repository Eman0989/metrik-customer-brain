import Link from "next/link";
import { ChevronDown, ArrowUpRight } from "lucide-react";
import { getMetrikData } from "@ui/lib/metrik/data";
import { getAllCustomerViews, getOverviewTotals } from "@ui/lib/metrik/selectors";
import { formatNumber, formatPercent } from "@ui/lib/metrik/format";
import { ChartDisclosure } from "@ui/components/overview-interactions";
import { Hint, Queue } from "@ui/components/commercial/controls";
import { summary, action, money, readable, slug } from "@ui/components/commercial/presentation";
import s from "@ui/components/commercial/views.module.css";
export default async function Overview() {
  const { data, meta } = await getMetrikData(),
    views = getAllCustomerViews(data),
    totals = getOverviewTotals(data);
  const rows = views.map((v) => summary(v, meta)),
    active = rows.filter((r) => r.status === "active").length,
    cancelled = rows.filter((r) => r.status === "cancelled").length;
  const order = meta.priority_order ?? ["high", "medium", "low"];
  const rank = (p: string | null) => {
    const i = order.indexOf(p ?? "");
    return i < 0 ? order.length : i;
  };
  const sorted = [...data.recommendations].sort(
    (a, b) =>
      rank(a.priority) - rank(b.priority) ||
      (b.estimated_impact ?? -Infinity) - (a.estimated_impact ?? -Infinity),
  );
  const queue = [...new Set(sorted.map((r) => r.customer_id))].flatMap((id) =>
    rows.filter((r) => r.id === id),
  );
  const pair = views.filter((v) => ["C1", "C2"].includes(v.customer.customer_id));
  const credits = pair[0]?.usage?.credits_consumed,
    same = credits != null && credits === pair[1]?.usage?.credits_consumed;
  const metrics = [
    [
      "Active MRR",
      money(totals.revenue, meta),
      active + " active accounts. " + cancelled + " cancelled accounts excluded.",
    ],
    [
      "Known contribution",
      money(totals.contribution, meta),
      `${active - totals.skipped} of ${active} active accounts have revenue, infrastructure and support costs. Other costs are excluded.`,
    ],
    [
      "Revenue at risk",
      money(totals.risk, meta),
      "Monthly exposure on flagged accounts. Losses are not confirmed.",
    ],
    [
      "Expansion candidates",
      formatNumber(queue.filter((r) => r.pillar === "Grow").length),
      "Accounts recommended for expansion review. Confirm business value first.",
    ],
  ];
  return (
    <div className={s.page}>
      <div className={s.metrics}>
        {metrics.map(([label, n, tip], i) => (
          <div key={label}>
            <span>
              {label}
              <Hint label={tip!} />
            </span>
            <strong data-testid={i === 0 ? "active-mrr" : undefined}>{n ?? "—"}</strong>
          </div>
        ))}
      </div>
      <span className="sr-only" data-testid="active-count">
        {active} active
      </span>
      <span className="sr-only" data-testid="cancelled-count">
        {cancelled} cancelled
      </span>
      <section className={s.hero}>
        <div className={s.heading}>
          <h2>{same ? "Same usage. Different outcomes." : "Customer comparison"}</h2>
          {same && <p>{formatNumber(credits)} credits each.</p>}
        </div>
        <div className={s.pair}>
          {pair.map((v) => {
            const r = summary(v, meta);
            return (
              <article data-light="" data-tone={slug(r.pillar)} key={r.id}>
                <Link className={s.company} href={"/customers/" + r.id}>
                  {r.name}
                  <ArrowUpRight size={15} />
                </Link>
                <div className={s.result}>
                  <div>
                    <strong>{r.success ?? "—"}</strong>
                    <small>Task success</small>
                  </div>
                  <div>
                    <b data-loss={r.cents != null && r.cents < 0}>
                      {(r.cents ?? 0) > 0 ? "+" : ""}
                      {r.amount ?? "—"}
                    </b>
                    <small>Contribution</small>
                  </div>
                </div>
                <div className={s.track} aria-hidden>
                  {r.rate != null && (
                    <div
                      className="meter-fill"
                      style={{ width: Math.max(0, Math.min(100, r.rate * 100)) + "%" }}
                    />
                  )}
                </div>
                <Link className={s.next} href={"/intelligence?pillar=" + slug(r.pillar)}>
                  <span>{action(r.pillar)}</span>
                  <b>
                    <ArrowUpRight size={14} />
                  </b>
                </Link>
              </article>
            );
          })}
        </div>
        <details className={s.fold}>
          <summary>
            Details <ChevronDown />
          </summary>
          <div className={s.pair}>
            {pair.map((v) => (
              <article key={v.customer.customer_id}>
                <b>{v.customer.display_name}</b>
                <p>Adoption · {formatPercent(v.adoption) ?? "—"}</p>
                <p>Credits per success · {formatNumber(v.creditsPerSuccess) ?? "—"}</p>
                <p>
                  {readable(v.part5?.value?.value_classification)} ·{" "}
                  {readable(v.part5?.value?.value_evidence_type)}
                </p>
                <p>
                  {v.part5?.value?.explanation} {v.part5?.value?.limitations.join(" ")}
                </p>
                <p>{v.recommendations[0]?.reasoning}</p>
                <Link className="underline" href={"/customers/" + v.customer.customer_id + "#evidence"}>
                  View evidence
                </Link>
              </article>
            ))}
          </div>
        </details>
      </section>
      <Queue rows={queue} />
      <ChartDisclosure
        rows={views.map((v) => ({
          id: v.customer.customer_id,
          name: v.customer.display_name ?? v.customer.customer_id,
          credits: v.usage?.credits_consumed ?? null,
          rate: v.successRate == null ? null : v.successRate * 100,
          pillar: v.recommendations[0]?.pillar ?? null,
          contribution:
            v.profitability?.contribution_amount == null
              ? null
              : v.profitability.contribution_amount / (meta.money_unit === "cents" ? 100 : 1),
        }))}
        currency={meta.currency}
      />
    </div>
  );
}
