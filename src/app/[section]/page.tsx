import { Lines } from "@ui/components/commercial/brief";
import { DetailLinks } from "@ui/components/commercial/detail-links";
import { notFound } from "next/navigation";
import Link from "next/link";
import { getMetrikData } from "@ui/lib/metrik/data";
import { getAllCustomerViews, getPart5Insights } from "@ui/lib/metrik/selectors";
import { formatMoney, formatNumber } from "@ui/lib/metrik/format";
import { Directory } from "@ui/components/commercial/controls";
import { summary } from "@ui/components/commercial/presentation";
import { Intelligence } from "@ui/components/commercial/intelligence";
import s from "@ui/components/workspace.module.css";

import { OutboundView } from "@ui/components/outbound-view";
import { ImpactSimulator } from "@ui/components/impact-simulator";
import { Capacity } from "@ui/components/capacity";
const pct = (x: number | null) => (x == null ? "—" : formatNumber(x) + "%");

export default async function Section({
  params,
  searchParams,
}: {
  params: Promise<{ section: string }>;
  searchParams: Promise<Record<string, string>>;
}) {
  const { section } = await params,
    q = await searchParams;
  if (section === "outbound") return <OutboundView key={q.prospect} initial={q.prospect} />;
  if (section === "impact") {
    const { data } = await getMetrikData();
    return (
      <ImpactSimulator
        names={Object.fromEntries(data.customers.map((c) => [c.customer_id, c.display_name]))}
      />
    );
  }
  const { data, meta } = await getMetrikData(),
    views = getAllCustomerViews(data),
    ins = getPart5Insights(data);
  const money = (x?: number | null) => formatMoney(x, meta) ?? "—";
  const customer = (id: string) => (
    <Link key={id} href={"/customers/" + id} className="font-medium hover:underline">
      {views.find((v) => v.customer.customer_id === id)?.customer.display_name ?? id}
    </Link>
  );
  if (section === "simulator")
    return (
      <Capacity
        key={q.customer}
        views={views.map((v) => ({ customer: v.customer, usage: v.usage, discovery: v.discovery }))}
        defaults={data.assumptions}
        initial={q.customer}
      />
    );
  if (section === "customers") return <Directory rows={views.map((v) => summary(v, meta))} />;
  if (section === "intelligence")
    return (
      <Intelligence data={data} views={views} meta={meta} q={q}>
        {ins.publicReference && (
          <>
            <p className="my-3 text-xs text-muted-foreground">
              These are public reports. They cannot establish churn rates or the outcomes of preview accounts.
            </p>
            <div className="grid gap-3 lg:grid-cols-2">
              {["stay", "leave"].map((direction) => (
                <div key={direction}>
                  <h3 className="mb-2 font-semibold">Reasons to {direction}</h3>
                  {ins.publicReference?.retention_patterns
                    .filter((x) => x.direction === direction)
                    .map((x) => (
                      <details className="border-t py-2" key={x.pattern_id}>
                        <summary className="cursor-pointer">
                          {x.title} · {x.unique_source_count} sources
                        </summary>
                        <p>{x.description}</p>
                        <details>
                          <summary>Limitations</summary>
                          <Lines items={x.limitations} />
                        </details>
                        {x.source_urls.map((u, i) => (
                          <a
                            key={u}
                            data-evidence={x.supporting_evidence_ids.join(",")}
                            href={u}
                            className="mr-3 underline"
                            target="_blank"
                            rel="noreferrer"
                          >
                            View source {i + 1}
                          </a>
                        ))}
                      </details>
                    ))}
                </div>
              ))}
            </div>
            <h3 className="my-3 font-semibold">Workflow library</h3>
            {ins.publicReference.use_cases.map((w) => (
              <details key={w.use_case_id} className="border-t py-2">
                <summary className="cursor-pointer">{w.title}</summary>
                <p>{w.suggested_workflow}</p>
                <p>Measure · {w.success_measurement}</p>
                <details>
                  <summary>How to start</summary>
                  <ol className="list-decimal pl-5">
                    {w.implementation_steps.map((step) => (
                      <li key={step}>{step}</li>
                    ))}
                  </ol>
                </details>
                {w.source_urls.map((u, i) => (
                  <a key={u} className="mr-3 underline" href={u} target="_blank" rel="noreferrer">
                    View source {i + 1}
                  </a>
                ))}
              </details>
            ))}
            <p className="mt-4 text-xs text-muted-foreground">
              Published cases · {ins.publicReference.candidate_companies.map((c) => c.name).join(", ")}.
              Subscription status unknown.
            </p>
          </>
        )}
      </Intelligence>
    );
  if (section === "reverse-icp") {
    const ranked = [...ins.segments].sort(
      (a, b) =>
        (a.rank ?? Infinity) - (b.rank ?? Infinity) ||
        Number(b.contribution_margin != null) - Number(a.contribution_margin != null),
    );
    const measured = ins.successPatterns.filter((p) => p.eligible_sample_size > 0),
      missing = ins.successPatterns.filter((p) => !p.eligible_sample_size);
    const margins = ranked.flatMap((x) => (x.contribution_margin == null ? [] : [x.contribution_margin]));
    const low = Math.min(-10, ...margins),
      high = Math.max(10, ...margins),
      zero = (-low / (high - low)) * 100;
    const [first, second] = ranked;
    return (
      <section className={s.page}>
        <div>
          <DetailLinks />
          <h2>Customer segment performance</h2>
          {first?.rank &&
            second?.rank &&
            first.contribution_margin != null &&
            second.contribution_margin != null &&
            Math.abs(first.contribution_margin - second.contribution_margin) < 0.1 && (
              <p>
                {first.segment_name} and {second.segment_name?.toLowerCase()} lead with nearly identical
                margins.
              </p>
            )}
        </div>
        <div className={s.ranking}>
          {ranked.map((x) => {
            const m = x.contribution_margin;
            return (
              <div
                key={x.segment_id}
                tabIndex={0}
                data-testid="segment-row"
                data-tip={`${x.segment_name} · ${m == null ? "Margin unavailable" : pct(m) + " margin"} · ${x.financial_sample_size} of ${x.customer_count} accounts measured`}
                className={s.industry}
                data-muted={!x.rank}
              >
                <span>{x.segment_name}</span>
                <div className={s.axis}>
                  <i style={{ left: zero + "%" }} />
                  {m != null && (
                    <>
                      <div
                        style={{
                          left: zero + (100 * Math.min(0, m)) / (high - low) + "%",
                          width: (100 * Math.abs(m)) / (high - low) + "%",
                          background: m < 0 ? "var(--negative)" : "var(--positive)",
                          transformOrigin: m < 0 ? "right" : "left",
                        }}
                      />
                    </>
                  )}
                </div>
                <b style={{ color: m != null && m < 0 ? "var(--negative)" : undefined }}>
                  {pct(m).replace("-", "−")}
                </b>
              </div>
            );
          })}
        </div>
        <div className={s.table}>
          <div className={s.segment}>
            <span>Industry</span>
            <span>Matched accounts</span>
            <span>Task success</span>
            <span>Margin</span>
            <span>Ranking</span>
          </div>
          {ranked.map((x) => (
            <details id={x.segment_id} key={x.segment_id}>
              <summary className={s.segment}>
                <span>{x.segment_name}</span>
                <span>
                  {x.financial_sample_size} of {x.customer_count}
                </span>
                <span>{pct(x.average_task_success)}</span>
                <span>{pct(x.contribution_margin).replace("-", "−")}</span>
                <span>{x.rank ? "#" + x.rank : "Unranked"}</span>
              </summary>
              <div className={s.body}>
                <p>
                  Average revenue {money(x.average_revenue?.amount_minor)} · Adoption{" "}
                  {pct(x.average_adoption)}
                </p>
                {!x.rank && (
                  <p>
                    {x.financial_sample_size < 3
                      ? "Too few matched accounts."
                      : "Incomplete financial coverage."}
                  </p>
                )}
                <div className="flex flex-wrap gap-4">{x.customer_ids.map(customer)}</div>
                <details>
                  <summary>Coverage and limitations</summary>
                  <Lines items={x.limitations} />
                </details>
              </div>
            </details>
          ))}
        </div>
        <div>
          <h3>Success patterns</h3>
          {measured.map((p) => (
            <details key={p.pattern_id}>
              <summary className={s.pattern}>
                <span>
                  <b>
                    {p.supporting_customer_count} of {p.eligible_sample_size}
                  </b>{" "}
                  eligible customers · {p.pattern_name.toLowerCase()}
                </span>
                <div aria-hidden>
                  {Array.from({ length: p.eligible_sample_size }, (_, i) => (
                    <i key={i} data-lit={i < p.supporting_customer_count} />
                  ))}
                </div>
              </summary>
              <div className={s.body}>
                <div className="flex flex-wrap gap-4">{p.example_customer_ids.map(customer)}</div>
                <Lines items={p.limitations} />
              </div>
            </details>
          ))}
          {missing.length > 0 && (
            <details>
              <summary>Missing data</summary>
              <p className={s.body}>{missing.map((p) => p.pattern_name).join(" · ")}</p>
            </details>
          )}
        </div>
        <div>
          <h3>Risk patterns</h3>
          {ins.investigations
            .filter((d) => d.findings.length)
            .map((d) => {
              const v = views.find((x) => x.customer.customer_id === d.customer_id);
              const reason = d.findings.includes("Infrastructure exceeds revenue")
                ? "Infrastructure exceeds revenue"
                : d.findings.includes("Technical friction requires investigation")
                  ? "Workflow friction"
                  : d.findings[0];
              return (
                <details key={d.customer_id}>
                  <summary className={s.concern}>
                    <b>{v?.customer.display_name ?? d.customer_id}</b>
                    <span>{reason}</span>
                    <span className="sr-only">View details</span>
                  </summary>
                  <div className={s.body}>
                    <Lines items={[d.investigation, ...d.corrective_actions]} />
                    <details>
                      <summary>Supporting signals</summary>
                      <Lines items={[...d.findings, ...d.limitations]} />
                    </details>
                    {customer(d.customer_id)}{" "}
                    {d.evidence_ids.map((e, i) => (
                      <Link
                        key={e}
                        href={"/customers/" + d.customer_id + "?evidence=" + e + "#evidence-" + e}
                      >
                        View evidence {i + 1}
                      </Link>
                    ))}
                  </div>
                </details>
              );
            })}
        </div>
        <details>
          <summary>Methodology and limitations</summary>
          <p className={s.body}>
            Ranking requires at least three financially matched accounts and 75% coverage in a shared currency
            and period. Margins include infrastructure and support costs only. Patterns in this synthetic
            sample do not establish causation or predict future customers.
          </p>
        </details>
      </section>
    );
  }
  notFound();
}
