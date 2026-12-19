import Link from "next/link";
import { ChevronDown } from "lucide-react";
import type { CustomerView } from "@ui/lib/metrik/selectors";
import type { MetrikData, Meta } from "@ui/lib/metrik/types";
import { Brief } from "./brief";
import { Signal } from "./controls";
import { action, money, pillars, readable, slug } from "./presentation";
import s from "./views.module.css";
const basis: Record<string, string> = { Protect: "at risk", Grow: "potential", Recover: "historical" };
export function Intelligence({
  data,
  views,
  q,
  meta,
  children,
}: {
  data: MetrikData;
  views: CustomerView[];
  q: Record<string, string>;
  meta: Meta;
  children: React.ReactNode;
}) {
  const selected = pillars.find((x) => slug(x) === q.pillar) ?? "Protect";
  const rows = (x: string) => data.recommendations.filter((r) => r.pillar === x);
  const list = rows(selected).filter((r) => !q.priority || r.priority === q.priority);
  const groups = [...new Set(views.map((v) => v.part5?.value?.value_classification))];
  return (
    <section className={s.page}>
      <nav aria-label="Recommendation categories" className={s.categories}>
        {pillars.map((x) => {
          const group = rows(x),
            amounts = group.flatMap((r) => (r.estimated_impact == null ? [] : [r.estimated_impact]));
          const total = amounts.length
            ? money(
                amounts.reduce((a, b) => a + b),
                meta,
              )
            : null;
          return (
            <Link
              key={x}
              scroll={false}
              aria-current={x === selected ? "page" : undefined}
              data-light=""
              data-tone={slug(x)}
              href={"?pillar=" + slug(x) + (q.priority ? "&priority=" + q.priority : "")}
            >
              <Signal name={x} />
              <div>
                <strong>{new Set(group.map((r) => r.customer_id)).size}</strong> accounts
              </div>
              <small>{total ? total + " " + basis[x] : "Unknown value"}</small>
            </Link>
          );
        })}
      </nav>
      <div>
        <div className={s.line}>
          <h2>Recommendations</h2>
          <nav aria-label="Priority" className={s.priority}>
            {["", "high", "medium", "low"].map((x) => (
              <Link
                key={x}
                scroll={false}
                aria-current={(q.priority ?? "") === x ? "page" : undefined}
                href={"?pillar=" + slug(selected) + (x ? "&priority=" + x : "")}
              >
                {x ? x[0].toUpperCase() + x.slice(1) : "All"}
              </Link>
            ))}
          </nav>
        </div>
        <div className={s.columnNames} aria-hidden="true">
          <span>Customer</span>
          <span>Action</span>
          <span>Priority</span>
          <span className={s.num}>Amount</span>
        </div>
        <div key={selected + q.priority} className={s.inbox + " reveal"}>
          {!list.length && <p>No recommendations at this priority.</p>}
          {list.map((r) => {
            const v = views.find((v) => v.customer.customer_id === r.customer_id),
              path = "/customers/" + r.customer_id;
            return (
              <details key={r.recommendation_id}>
                <summary>
                  <span className={s.identity}>{v?.customer.display_name ?? r.customer_id}</span>
                  <span>
                    {r.pillar === "Protect"
                      ? "Investigate failures"
                      : r.pillar === "Grow"
                        ? "Explore team expansion"
                        : action(r.pillar)}
                  </span>
                  <span className={s.level}>
                    {r.priority ?? "Unknown"}
                    <span className="sr-only"> priority</span>
                  </span>
                  <span className={s.num}>
                    {r.estimated_impact == null
                      ? "—"
                      : money(r.estimated_impact, meta) + " " + basis[selected]}
                  </span>
                  <ChevronDown />
                </summary>
                {v ? <Brief v={v} meta={meta} /> : <Link href={path}>View customer ↗</Link>}
              </details>
            );
          })}
        </div>
      </div>
      <div className={s.folds}>
        <details className={s.fold}>
          <summary>
            Customer value <ChevronDown />
          </summary>
          <div className={s.value}>
            {groups.map((g) => {
              const accounts = views.filter((v) => v.part5?.value?.value_classification === g);
              return (
                <div key={g}>
                  <b>
                    {g === "LOW_VALUE" ? "Possible friction" : readable(g)} · {accounts.length}
                  </b>
                  {accounts.map((v) => (
                    <Link key={v.customer.customer_id} href={"/customers/" + v.customer.customer_id}>
                      {v.customer.display_name}
                      {v.part5?.value?.value_evidence_type !== "UNKNOWN_VALUE" && (
                        <span>{readable(v.part5?.value?.value_evidence_type)}</span>
                      )}
                    </Link>
                  ))}
                </div>
              );
            })}
          </div>
        </details>
        {children && (
          <details className={s.fold}>
            <summary>
              Evidence &amp; sources <ChevronDown />
            </summary>
            <div className={s.research}>{children}</div>
          </details>
        )}
      </div>
    </section>
  );
}
