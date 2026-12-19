import Link from "next/link";
import { notFound } from "next/navigation";
import { getMetrikData } from "@ui/lib/metrik/data";
import { getCustomerView } from "@ui/lib/metrik/selectors";
import { formatDate, formatNumber as n, formatPercent as pct } from "@ui/lib/metrik/format";
import { Signal } from "@ui/components/commercial/controls";
import { money, readable } from "@ui/components/commercial/presentation";
import { Brief, Lines, human, missing } from "@ui/components/commercial/brief";
import { DetailLinks, Ask } from "@ui/components/commercial/detail-links";
import s from "@ui/components/commercial/detail.module.css";
export default async function Profile({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ evidence?: string }>;
}) {
  const { id } = await params,
    { evidence } = await searchParams,
    { data, meta } = await getMetrikData(),
    v = getCustomerView(data, id);
  if (!v) notFound();
  const { customer: c, usage: u, profitability: p, part5: a } = v,
    value = a?.value,
    segment = data.part5?.segments.find((x) => x.customer_ids.includes(id)),
    history = c.customer_status === "cancelled",
    gaps = missing(v),
    flows = a?.workflows ?? [],
    days = a?.time_to_value?.first_verified_outcome_days;
  const valueLabel =
    value?.value_classification === "LOW_VALUE"
      ? "Possible friction"
      : !value || value.value_classification === "INSUFFICIENT_EVIDENCE"
        ? "Value not yet verified"
        : readable(value.value_classification);
  const amount = money(p?.contribution_amount, meta);
  const metrics = [
    [
      "Adoption",
      pct(v.adoption),
      u?.active_users != null && v.discovery?.expected_users != null
        ? n(u.active_users) + " of " + n(v.discovery.expected_users) + " users"
        : u?.active_users != null
          ? n(u.active_users) + " active users"
          : null,
    ],
    [
      "Credit usage",
      pct(v.creditUtilisation),
      u?.credits_consumed != null && u.total_credits != null
        ? n(u.credits_consumed) + " of " + n(u.total_credits)
        : null,
    ],
    ["Task success", pct(v.successRate), u?.tasks_failed != null ? n(u.tasks_failed) + " failed" : null],
    [
      history ? "Historical contribution" : "Contribution",
      amount,
      v.contributionMargin != null ? pct(v.contributionMargin) + " margin" : null,
    ],
  ];
  return (
    <section className={s.profile} data-testid="customer-profile">
      <DetailLinks />
      <div className={s.line}>
        <div>
          <Link href="/customers">← Customers</Link>
          <div className={s.name}>
            <h2>{c.display_name}</h2>
            <Signal name={v.recommendations[0]?.pillar ?? ""} />
          </div>
          <small>
            {segment ? <Link href={"/reverse-icp#" + segment.segment_id}>{c.industry} ↗</Link> : c.industry} ·{" "}
            {human(c.customer_status)}
          </small>
        </div>
        <div className={s.buttons}>
          <Ask />
          <Link href={"/simulator?customer=" + id}>Simulate ↗</Link>
        </div>
      </div>
      <div className={s.strip}>
        {metrics.map(([label, number, context], i) => (
          <div key={label}>
            <small>{label}</small>
            <strong data-loss={i === 3 && (p?.contribution_amount ?? 0) < 0}>{number ?? "—"}</strong>
            {context && <small>{context}</small>}
          </div>
        ))}
      </div>
      <Brief v={v} meta={meta} profile />
      <div className={s.folds}>
        {gaps.length > 0 && (
          <details>
            <summary>
              Missing information<small>{gaps.length} fields</small>
            </summary>
            <Lines items={gaps.map(human)} />
          </details>
        )}
        <details id="financial">
          <summary>
            Financial breakdown
            <small>
              {history ? "Historical" : "Preview"}
              {amount ? " · " + amount : ""}
            </small>
          </summary>
          {[
            ["Subscription revenue", money(p?.subscription_revenue, meta)],
            ["Infrastructure", money(p?.infrastructure_cost, meta)],
            ["Support", money(p?.support_cost, meta)],
            ["Contribution", amount],
          ].map(([label, x]) => (
            <div className={s.line} key={label}>
              {label}
              <b>{x ?? "—"}</b>
            </div>
          ))}
          <small>
            Only these costs are included. {history && "Historical revenue is excluded from active MRR."}
          </small>
        </details>
        <details id="value">
          <summary>
            Customer value
            <small>
              {valueLabel}
              {value?.confidence === "limited" ? " · Limited confidence" : ""}
            </small>
          </summary>
          <Lines
            items={[
              ...(value?.positive_indicators ?? []),
              ...(value?.negative_indicators ?? []),
              a?.diagnosis?.findings.includes("Infrastructure exceeds revenue")
                ? "Infrastructure alone costs more than the subscription."
                : null,
              days == null
                ? "Business outcomes remain unverified."
                : "First verified outcome after " + days + " days.",
              u?.tasks_successful != null ? n(u.tasks_successful) + " successful tasks." : null,
              v.creditsPerSuccess != null ? n(v.creditsPerSuccess) + " credits per successful task." : null,
            ]}
          />
          <details>
            <summary>How we assessed this</summary>
            <Lines
              items={[
                value?.value_evidence_type && value.value_evidence_type !== "UNKNOWN_VALUE"
                  ? readable(value.value_evidence_type)
                  : null,
                value?.explanation,
                a?.matrix?.interpretation,
                ...(value?.missing_information.map((x) => "Unconfirmed: " + x) ?? []),
                ...(value?.limitations ?? []),
              ]}
            />
          </details>
        </details>
        <details id="timeline">
          <summary>
            <span>Timeline</span>
            <small>{v.events.length} events</small>
          </summary>
          {v.events.map((e, i) => (
            <div data-testid="timeline-event" className={s.event} key={i}>
              <small>
                {formatDate(e.date)} · {human(e.type)}
              </small>
              <p>{e.description}</p>
            </div>
          ))}
        </details>
        <details id="workflows">
          <summary>
            Suggested workflows<small>{flows.length} suggestions</small>
          </summary>
          <p>Hypothetical ideas from public examples. These are not recorded customer activities.</p>
          {flows.map((w) => (
            <details key={w.use_case_id}>
              <summary>{w.recommended_workflow}</summary>
              <Lines
                items={[w.why_it_fits, w.first_practical_step, w.success_measurement, ...w.limitations]}
              />
              {w.source_urls.map((url, i) => (
                <a
                  key={url}
                  data-evidence={w.supporting_evidence_ids.join(",")}
                  href={url}
                  target="_blank"
                  rel="noreferrer"
                >
                  Public source {i + 1} ↗
                </a>
              ))}
            </details>
          ))}
        </details>
        <details id="evidence" open={v.evidence.some((e) => e.evidence_id === evidence)}>
          <summary>
            <span>Evidence</span>
            <small>
              {v.evidence.length} {v.evidence.length === 1 ? "source" : "sources"}
            </small>
          </summary>
          {v.evidence.map((e, i) => (
            <details key={e.evidence_id} id={"evidence-" + e.evidence_id} open={evidence === e.evidence_id}>
              <summary data-testid={"evidence-" + e.evidence_id}>
                {human(e.data_origin)} record {i + 1}
              </summary>
              <p data-testid="evidence-detail">{e.claim}</p>
              <small>Reference · {e.evidence_id}</small>
            </details>
          ))}
        </details>
      </div>
    </section>
  );
}
