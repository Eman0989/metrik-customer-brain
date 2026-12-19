import Link from "next/link";
import type { CustomerView } from "@ui/lib/metrik/selectors";
import type { Meta } from "@ui/lib/metrik/types";
import { formatNumber as n, formatPercent as pct } from "@ui/lib/metrik/format";
import { money, action } from "./presentation";
import s from "./detail.module.css";

export const human = (x?: string | null) =>
  x ? x[0].toUpperCase() + x.slice(1).replaceAll("_", " ").toLowerCase() : "—";
export function finding(x: string) {
  return (
    (
      {
        "Negative statement contribution": "Recorded costs exceed revenue.",
        "Infrastructure exceeds revenue": "Infrastructure alone costs more than the subscription.",
        "Technical friction requires investigation": "Check the failed workflows for technical issues.",
        "Limited benefit with adverse signals": "Customer benefits remain unverified.",
        "Frequent failures": "Tasks frequently fail.",
        "Reliable task completion (technical only)": "Tasks usually finish successfully.",
      } as Record<string, string>
    )[x] ?? x
  );
}
export function Lines({ items }: { items: (string | null | undefined)[] }) {
  return (
    <ul className={s.lines}>
      {Array.from(new Set(items.filter((x): x is string => !!x).map(finding))).map((x) => (
        <li key={x}>{x}</li>
      ))}
    </ul>
  );
}
export function missing(v: CustomerView) {
  return [
    v.discovery?.expected_users == null ? "planned user count" : "",
    v.successRate == null ? "task outcomes" : "",
    v.profitability?.infrastructure_cost == null ? "infrastructure costs" : "",
    v.profitability?.support_cost == null ? "support costs" : "",
    v.profitability?.subscription_revenue == null ? "subscription revenue" : "",
  ].filter(Boolean);
}
export function Brief({ v, meta, profile = false }: { v: CustomerView; meta: Meta; profile?: boolean }) {
  const r = v.recommendations[0],
    u = v.usage,
    a = v.part5,
    p = v.profitability,
    kind = r?.pillar,
    id = v.customer.customer_id,
    path = "/customers/" + id;
  const gaps = missing(v),
    cost = p?.contribution_amount,
    failed = u?.tasks_failed,
    attempts = u?.tasks_attempted;
  const reasons =
    kind === "Protect"
      ? [
          failed != null && attempts != null
            ? n(failed) + " of " + n(attempts) + " tasks failed."
            : v.evidence[0]?.claim,
          cost != null && cost < 0
            ? "Recorded costs exceed monthly revenue by " + money(Math.abs(cost), meta) + "."
            : null,
        ]
      : kind === "Grow"
        ? [
            u?.tasks_successful != null && attempts != null
              ? n(u.tasks_successful) + " of " + n(attempts) + " tasks succeeded."
              : v.evidence[0]?.claim,
            u?.active_users != null && v.discovery?.expected_users != null
              ? n(u.active_users) + " of " + n(v.discovery.expected_users) + " planned users are active."
              : null,
          ]
        : kind === "Recover"
          ? [v.evidence[0]?.claim, "The original requirement still needs verification."]
          : [gaps.length ? "Missing " + new Intl.ListFormat("en").format(gaps) + "." : v.evidence[0]?.claim];
  const step =
    kind === "Protect" && failed
      ? "Repair and retest a failing workflow before proposing an upgrade."
      : kind === "Data check" && gaps.length
        ? "Collect the missing records before assessing profitability."
        : r?.reasoning;
  const amount = money(r?.estimated_impact, meta);
  return (
    <section className={profile ? s.card : s.brief} id={profile ? "recommendation" : undefined}>
      {profile && (
        <div className={s.line}>
          <h3>{action(kind)}</h3>
          <small>{human(r?.priority)} priority</small>
        </div>
      )}
      <div className={s.split}>
        <div>
          <small>Why</small>
          <Lines items={reasons} />
        </div>
        <div>
          <small>Next step</small>
          <p>{step}</p>
        </div>
      </div>
      {!profile && (
        <div className={s.metrics}>
          <span>{n(u?.credits_consumed) ?? "—"} credits</span>
          <span>{pct(v.successRate) ?? "—"} success</span>
          <span>{pct(v.adoption) ?? "—"} adoption</span>
        </div>
      )}
      <div className={s.links}>
        {profile ? (
          amount && (
            <b>
              {amount} {kind === "Recover" ? "historical" : kind === "Protect" ? "at risk" : "potential"}
            </b>
          )
        ) : (
          <Link href={path}>View customer ↗</Link>
        )}
        {profile ? (
          <a href="#evidence">View evidence ↗</a>
        ) : (
          <>
            <Link href={path + "#evidence"}>Evidence</Link>
            <Link href={path + "#ask-metrik"}>Ask Metrik</Link>
          </>
        )}
      </div>
      <details>
        <summary>Supporting evidence</summary>
        <Lines
          items={[
            r?.reasoning,
            ...(a?.diagnosis?.findings ?? []),
            ...(a?.diagnosis?.corrective_actions ?? []),
          ].filter((x) => x !== step)}
        />
        {a?.workflows[0] && <Link href={path + "#workflows"}>{a.workflows[0].recommended_workflow} ↗</Link>}
        {r?.evidence_ids.map((e, i) => (
          <Link key={e} href={path + "?evidence=" + e + "#evidence-" + e}>
            Source {i + 1} ↗
          </Link>
        ))}
      </details>
      <details>
        <summary>Assessment limitations</summary>
        <Lines
          items={[
            ...(a?.value?.limitations ?? []),
            ...(a?.diagnosis?.limitations ?? []),
            "Contribution includes infrastructure and support costs only.",
          ]}
        />
      </details>
    </section>
  );
}
