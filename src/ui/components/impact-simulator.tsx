"use client";
import Link from "next/link";
import { useState } from "react";
import snapshot from "@ui/mocks/metrik-impact-scenarios.json";
import impact from "@ui/mocks/metrik-impact-v5.json";
import { accountScenarios, scenarioInputs } from "@ui/lib/profitability/impact";
import { money as currency } from "./commercial/presentation";
import { formatNumber } from "@ui/lib/metrik/format";
import { Card } from "@ui/components/ui/card";
import { Button } from "@ui/components/ui/button";
import { Input } from "@ui/components/ui/input";
import s from "./workspace.module.css";
const money = (n: number | null | undefined) =>
  currency(n, { currency: snapshot.currency, money_unit: "cents" }) ?? "—";
const fields = [
  ["infrastructure_reduction", "Infrastructure reduction", "%"],
  ["expanded_price_cents", "Expanded plan", "$/month"],
  ["recovery_probability", "Recovery probability", "%"],
  ["monthly_reviews", "Monthly reviews", "reviews"],
  ["manual_minutes", "Manual review", "min"],
  ["assisted_minutes", "With METRIK", "min"],
  ["hourly_cents", "Employee cost", "$/hour"],
] as const;
const initial = Object.fromEntries(
  fields.map(([k, , unit]) => [
    k,
    snapshot.assumptions[k] == null
      ? ""
      : String(
          unit === "%"
            ? snapshot.assumptions[k] * 100
            : unit.startsWith("$")
              ? snapshot.assumptions[k] / 100
              : snapshot.assumptions[k],
        ),
  ]),
);
export function ImpactSimulator({ names }: { names: Record<string, string | null> }) {
  const [form, set] = useState(initial);
  const valid = scenarioInputs.safeParse(
    Object.fromEntries(
      fields.map(([k, , unit]) => {
        const x = form[k],
          n = Number(x);
        return [
          k,
          x === ""
            ? null
            : unit === "%"
              ? n / 100
              : unit.startsWith("$")
                ? Math.abs(n * 100 - Math.round(n * 100)) < 1e-7
                  ? Math.round(n * 100)
                  : NaN
                : n,
        ];
      }),
    ),
  );
  let result: ReturnType<typeof accountScenarios> | null = null;
  if (valid.success) {
    try {
      result = accountScenarios(snapshot.accounts, valid.data);
    } catch {
      result = null;
    }
  }
  const measured = impact.data.part8.impact.measurements;
  const ops = result?.operations,
    a = result?.assumptions;
  const mins = [a?.manual_minutes, a?.assisted_minutes];
  return (
    <section className={s.page}>
      <div className={s.line}>
        <h2>Potential business impact</h2>
        <small>Illustrative scenario</small>
      </div>
      {!result ? (
        <p role="alert">
          Check the assumptions. Use valid rates, whole review counts and a plan price at least as high as the
          current subscription.
        </p>
      ) : (
        <>
          <div className={s.cases}>
            {result.cases.map((c) => {
              const amount =
                c.kind === "PROTECT"
                  ? c.monthly_improvement_cents
                  : c.kind === "GROW"
                    ? c.incremental_monthly_cents
                    : c.weighted_monthly_if_eligible_cents;
              return (
                <article data-light="" key={c.customer_id} data-testid={c.kind.toLowerCase()}>
                  <small data-kind={c.kind}>
                    <i />
                    {c.kind[0] + c.kind.slice(1).toLowerCase()}
                  </small>
                  <h3>{names[c.customer_id] ?? c.customer_id}</h3>
                  <div>
                    <strong key={amount} className="reveal">
                      {c.kind !== "RECOVER" && amount != null && amount > 0 ? "+" : ""}
                      {money(amount)}
                    </strong>{" "}
                    / month
                  </div>
                  <p>
                    {c.kind === "PROTECT" ? (
                      <>
                        Contribution · {money(c.current_contribution_cents)} →{" "}
                        {money(c.projected_contribution_cents)}
                      </>
                    ) : c.kind === "GROW" ? (
                      "Potential expansion"
                    ) : (
                      "Weighted opportunity · Eligibility pending"
                    )}
                  </p>
                  <button
                    className={s.editCase}
                    aria-label={"Edit " + c.kind.toLowerCase() + " assumption"}
                    onClick={(e) => {
                      const field = c.kind === "PROTECT" ? 0 : c.kind === "GROW" ? 1 : 2;
                      const input = e.currentTarget
                        .closest("section")
                        ?.querySelector<HTMLInputElement>("#assumption-" + field);
                      const details = input?.closest("details");
                      if (details) details.open = true;
                      input?.focus();
                    }}
                  >
                    ↗
                  </button>
                </article>
              );
            })}
          </div>
          <div data-testid="operations" className={s.operations}>
            <div className={s.line}>
              <h3>Operational capacity</h3>
              <small>{formatNumber(a?.monthly_reviews) ?? "—"} monthly reviews</small>
            </div>
            <div className={s.hours}>
              <div>
                <strong>{formatNumber(ops?.hours_saved) ?? "—"} hours</strong>
                <p>Potential monthly time saved</p>
              </div>
              <div>
                {mins.map((n, i) => (
                  <div className={s.review} key={i}>
                    <span>{i ? "With METRIK" : "Manual review"}</span>
                    <div className={s.bar}>
                      {n != null && (
                        <div
                          style={{
                            width: (100 * n) / Math.max(1, ...mins.map((v) => v ?? 0)) + "%",
                            background: i ? "#71c6a9" : "#aaaab4",
                          }}
                        />
                      )}
                    </div>
                    <b>{n ?? "—"} min</b>
                  </div>
                ))}
              </div>
            </div>
            <div className={s.values}>
              <div>
                <b>{money(ops?.capacity_value_cents)}</b>
                <small>Monthly capacity value</small>
              </div>
              <div>
                <b>{money(ops?.annual_capacity_value_cents)}</b>
                <small>Annual capacity value</small>
              </div>
              <p>
                Hypothetical capacity value.
                <br />
                No payroll savings verified.
              </p>
            </div>
          </div>
        </>
      )}
      <div>
        <details>
          <summary>Adjust assumptions</summary>
          <div className={s.form}>
            {fields.map(([k, label, unit]) => (
              <div key={k}>
                <label>
                  {label}
                  <span>
                    <Input
                      type="number"
                      id={"assumption-" + fields.findIndex(([key]) => key === k)}
                      aria-label={label}
                      min={0}
                      max={unit === "%" ? 100 : unit === "min" ? 1440 : undefined}
                      step={unit.startsWith("$") ? 0.01 : unit === "reviews" ? 1 : "any"}
                      value={form[k]}
                      onChange={(e) => set({ ...form, [k]: e.target.value })}
                    />
                    {unit}
                  </span>
                </label>
                {unit === "%" && (
                  <input
                    type="range"
                    min="0"
                    max="100"
                    step="1"
                    aria-label={label + " slider"}
                    value={form[k] || 0}
                    onChange={(e) => set({ ...form, [k]: e.target.value })}
                  />
                )}
              </div>
            ))}
            <Button variant="outline" onClick={() => set(initial)}>
              Reset assumptions
            </Button>
          </div>
        </details>
        <details>
          <summary>Calculation details and sources</summary>
          <div className={s.body}>
            {result?.cases.map((c) => (
              <details key={c.customer_id}>
                <summary>{names[c.customer_id]}</summary>
                <p>
                  {c.kind === "PROTECT" ? (
                    <>
                      Revenue exposure {money(c.exposure_cents)} · Annual improvement{" "}
                      {money(c.annual_improvement_cents)} · Projected margin{" "}
                      {c.projected_margin_pct == null ? "—" : c.projected_margin_pct.toFixed(2) + "%"}
                    </>
                  ) : c.kind === "GROW" ? (
                    <>Annual expansion {money(c.annual_incremental_cents)}</>
                  ) : (
                    <>
                      Historical monthly revenue {money(c.historical_monthly_cents)} · Eligibility requires
                      verification
                    </>
                  )}{" "}
                </p>
                {c.evidence_ids.map((ref, i) => (
                  <Link
                    key={ref}
                    className="mr-3 underline"
                    href={"/customers/" + c.customer_id + "?evidence=" + ref + "#evidence-" + ref}
                  >
                    Source {i + 1} ↗
                  </Link>
                ))}
              </details>
            ))}
            <p>
              Active MRR {money(measured.active_mrr)} · Historical cancelled payments{" "}
              {money(measured.cancelled_last_paid_revenue)}. Amounts are separate.
            </p>
          </div>
        </details>
        <details className={s.portfolio}>
          <summary className="cursor-pointer">Portfolio scenarios · hypothetical monthly impact</summary>
          <p className="my-3 text-muted-foreground">
            Separate portfolio assumptions for {measured.accounts} accounts. Exposure{" "}
            {money(measured.exposure_cents)} · measured losses {money(measured.observed_negative_cents)} ·{" "}
            {measured.outbound_count} contact opportunities.
          </p>
          <div className="grid gap-3 lg:grid-cols-3">
            {Object.entries(impact.data.part8.impact.scenarios).map(([name, s]) => (
              <Card key={name} className="gap-2 p-4">
                <h3 className="font-semibold capitalize">{name}</h3>
                <p>Recovery · {money(s.expected_recovery_cents)}</p>
                <p>Expansion · {money(s.expected_expansion_cents)}</p>
                <p>Potential retained · {money(s.potential_retained_cents)}</p>
                <p>Infrastructure savings · {money(s.potential_infrastructure_savings_cents)}</p>
                <p>Capacity value · {money(s.capacity_value_cents)}</p>
                <p className="text-xs text-muted-foreground">
                  {s.assumptions.recovery_rate * 100}% recovery · {s.assumptions.expansion_rate * 100}%
                  expansion · {s.assumptions.retention_rate * 100}% retention ·{" "}
                  {s.assumptions.optimisation_rate * 100}% optimisation
                </p>
              </Card>
            ))}
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            {impact.data.part8.impact.limitations.join(" ")}
          </p>
        </details>
      </div>
    </section>
  );
}
