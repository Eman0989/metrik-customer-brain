"use client";
import { useState } from "react";
import Link from "next/link";
import s from "./workspace.module.css";
import { Button } from "@ui/components/ui/button";
import { Input } from "@ui/components/ui/input";
import { formatNumber } from "@ui/lib/metrik/format";
import { projectCredits, type CustomerView } from "@ui/lib/metrik/selectors";
import type { Assumptions } from "@ui/lib/metrik/types";
type Account = Pick<CustomerView, "customer" | "discovery" | "usage">;
export function Capacity({
  views,
  defaults,
  initial,
}: {
  views: Account[];
  defaults: Assumptions;
  initial?: string;
}) {
  const [id, select] = useState(initial || "C2"),
    v = views.find((x) => x.customer.customer_id === id) ?? views[0];
  return (
    <section className={s.page}>
      <div className={s.line}>
        <select
          aria-label="Customer"
          className="rounded-md border bg-background p-2"
          value={v.customer.customer_id}
          onChange={(e) => select(e.target.value)}
        >
          {views.map((x) => (
            <option key={x.customer.customer_id} value={x.customer.customer_id}>
              {x.customer.display_name}
            </option>
          ))}
        </select>
        <Link href="/impact" className={s.link}>
          Model business impact ↗
        </Link>
      </div>
      <Inputs key={v.customer.customer_id} v={v} defaults={defaults} />
    </section>
  );
}
function Inputs({ v, defaults }: { v: Account; defaults: Assumptions }) {
  const expected = v.discovery?.expected_users;
  const initialTarget = String(
    expected && defaults.target_adoption_pct != null ? (expected * defaults.target_adoption_pct) / 100 : "",
  );
  const [target, setTarget] = useState(initialTarget),
    [rate, setRate] = useState(String(defaults.credit_reduction_pct ?? "")),
    [multiple, setMultiple] = useState(defaults.plan_capacity_multiplier ?? 1);
  const result =
    expected &&
    target &&
    rate &&
    Number.isInteger(+target) &&
    +target >= 0 &&
    +target <= 100000 &&
    +rate >= 0 &&
    +rate <= 80
      ? projectCredits(v, defaults, {
          target_adoption_pct: (+target / expected) * 100,
          credit_reduction_pct: +rate,
          plan_capacity_multiplier: multiple,
        })
      : null;
  const gap = result ? Math.max(0, result.projected - result.capacity) : null;
  const base = v.usage?.total_credits;
  const maxUsers = Math.min(100000, Math.max(1, (expected ?? 10) * 2, Number(initialTarget) || 0));
  const scale = result ? Math.max(result.projected, result.capacity, 1) : 1;
  const reset = () => {
    setTarget(initialTarget);
    setRate(String(defaults.credit_reduction_pct ?? ""));
    setMultiple(defaults.plan_capacity_multiplier ?? 1);
  };
  return (
    <>
      <div className={s.strip}>
        {[
          [v.usage?.active_users, "Active users"],
          [expected, "Expected users"],
          [v.usage?.credits_consumed, "Credits used"],
        ].map(([n, label]) => (
          <div key={label}>
            <small>{label}</small>
            <strong>{typeof n === "number" ? formatNumber(n) : "—"}</strong>
          </div>
        ))}
      </div>
      <div className={s.calc}>
        <div className={s.controls}>
          <div className={s.line}>
            <h3>Team rollout</h3>
            <Button size="sm" variant="ghost" onClick={reset}>
              Reset
            </Button>
          </div>
          {(
            [
              ["Active users", target, setTarget, maxUsers, "target-users"],
              ["Credit optimisation", rate, setRate, 80, "optimization-percent"],
            ] as const
          ).map(([label, value, set, max, id]) => (
            <div className={s.field} key={id}>
              <label className={s.line}>
                {label}
                <span>
                  <Input
                    type="number"
                    aria-label={label}
                    data-testid={id}
                    min={0}
                    step={id === "target-users" ? 1 : "any"}
                    max={id === "target-users" ? 100000 : 80}
                    value={value}
                    onChange={(e) => set(e.target.value)}
                  />
                  {id === "optimization-percent" ? "%" : ""}
                </span>
              </label>
              <input
                aria-label={label + " slider"}
                type="range"
                min={0}
                max={max}
                value={Math.min(max, Number(value))}
                onChange={(e) => set(e.target.value)}
              />
            </div>
          ))}
          <label className={s.field}>
            <span className={s.line}>
              Plan capacity <b>{multiple}×</b>
            </span>
            <input
              aria-label="Plan capacity"
              type="range"
              min=".5"
              max="3"
              step=".1"
              value={multiple}
              onChange={(e) => setMultiple(+e.target.value)}
            />
          </label>
        </div>
        <div className={s.projection} aria-live="polite">
          <small>Hypothetical projection</small>
          {result && gap != null ? (
            <>
              <strong className="reveal" key={result.projected} data-testid="projected-credits">
                {formatNumber(result.projected)}
              </strong>
              Projected monthly credits
              <div className={s.capacityBar} aria-hidden>
                <div style={{ width: (100 * Math.min(result.capacity, result.projected)) / scale + "%" }} />
                <div style={{ width: (100 * gap) / scale + "%" }} />
              </div>
              <div className={s.line}>
                <div>
                  <b data-testid="capacity">{formatNumber(result.capacity)}</b>
                  <small>Available</small>
                </div>
                <div className="text-right">
                  <b
                    className="reveal"
                    key={gap}
                    data-testid="capacity-shortfall"
                    style={{ color: gap ? "var(--warning)" : "var(--positive)" }}
                  >
                    {formatNumber(gap)}
                  </b>
                  <small>Shortfall</small>
                </div>
              </div>
              <p>
                {gap
                  ? base && base > 0
                    ? `At ${formatNumber(+target)} users, demand is ${+(result.projected / base).toFixed(3)}× the original plan.`
                    : "Demand exceeds available capacity."
                  : `${formatNumber(result.capacity - result.projected)} credits would remain available.`}
              </p>
            </>
          ) : (
            <p>
              Missing data or invalid inputs. Check the user target, plan allowance and optimisation (0–80%).
            </p>
          )}
        </div>
      </div>
      <details>
        <summary>How this is calculated</summary>
        <div className={s.body}>
          <p>We assume each new user does the same mix of work as current users.</p>
          <details>
            <summary>Projection formula</summary>
            <p>Credits per active user × target users × (1 − optimisation rate).</p>
            <p>Available credits = current allowance × selected plan factor.</p>
            <p>Enter up to 100,000 users in the number field.</p>
          </details>
        </div>
      </details>
    </>
  );
}
