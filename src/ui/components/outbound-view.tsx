"use client";
import { useState } from "react";
import snapshot from "@ui/mocks/metrik-outbound-v4.json";
import { Button } from "@ui/components/ui/button";
import s from "./workspace.module.css";
const network = snapshot.data.part7,
  ops = network.ranked_opportunities;
export function OutboundView({ initial }: { initial?: string }) {
  const [filter, set] = useState(""),
    [selected, pick] = useState(initial || ops[0].prospect_id);
  const [drafts, save] = useState(() =>
    network.drafts.map((d) => ({ ...d, message: d.message.replace("\n", "\n\n").replace(" — ", "\n\n— ") })),
  );
  const rows = ops.filter((o) => !filter || o.decision === filter),
    op = rows.find((o) => o.prospect_id === selected) ?? rows[0];
  const draft = drafts.find((d) => d.prospect_id === op.prospect_id),
    history = network.outreach.filter((d) => d.prospect_id === op.prospect_id);
  function change(patch: { message?: string; approval_status: string }) {
    save(drafts.map((d) => (d === draft ? { ...d, ...patch } : d)));
  }
  const labels: Record<string, string> = {
    "": "All",
    CONTACT: "Contact",
    INVESTIGATE: "Investigate",
    MONITOR: "Monitor",
    DO_NOT_CONTACT: "Do not contact",
  };
  const prospect = network.prospects.find((p) => p.prospect_id === op.prospect_id);
  const sender = op.recommended_sender;
  const clean = (x: string) => x.replaceAll("_", " ").toLowerCase();
  const display = (x: string) => x.replace(/^Your /, "The ").replace("your ", "the ");
  return (
    <section className={s.page} data-workspace="outbound">
      <div className={s.strip}>
        {[
          [ops.length, "Prospects"],
          [ops.filter((o) => o.decision === "CONTACT").length, "Contact"],
          [network.employees.length, "Employees"],
          [network.relationships.length, "Connections"],
        ].map(([n, label]) => (
          <div key={label}>
            <small>{label}</small>
            <strong>{n}</strong>
          </div>
        ))}
      </div>
      <div className={s.tabs} role="group" aria-label="Prospect decision">
        {Object.entries(labels).map(([k, label]) => (
          <button key={k} aria-pressed={filter === k} onClick={() => set(k)}>
            {label} <span>{ops.filter((o) => !k || o.decision === k).length}</span>
          </button>
        ))}
      </div>
      <div className={s.workspace}>
        <div className={s.list} key={filter}>
          {rows.map((o) => (
            <button
              key={o.prospect_id}
              data-testid="opportunity-row"
              aria-pressed={o === op}
              onClick={() => pick(o.prospect_id)}
            >
              <span>
                {o.company_name}
                <small data-kind={o.decision}>
                  <i />
                  {labels[o.decision]}
                </small>
              </span>{" "}
              <b>{o.score ?? "—"}</b>
            </button>
          ))}
        </div>
        <article
          className={s.detail + " reveal"}
          data-decision={op.decision}
          data-testid="prospect-detail"
          key={op.prospect_id}
        >
          <div className={s.line}>
            <div>
              <h2>{op.company_name}</h2>
              <small data-kind={op.decision}>
                <i />
                {labels[op.decision]}
              </small>
            </div>
            <div className={s.score}>
              <strong>{op.score ?? "—"}</strong> / 100<small>Opportunity score</small>
            </div>
          </div>
          {op.decision !== "CONTACT" && (
            <p className={s.notice}>
              {op.reasons.map((x) => (
                <span className="block" key={x}>
                  {x.replaceAll("_", " ")}
                </span>
              ))}
            </p>
          )}
          {history.map((h) => (
            <p key={h.outreach_id}>
              Existing outreach · {h.delivery_status} · {h.approval_status}
            </p>
          ))}
          <div className={s.reasons}>
            <div>
              <small>Why them</small>
              {prospect?.industry && prospect.need
                ? `${prospect.industry} team looking to ${prospect.need.toLowerCase()}.`
                : (prospect?.need ?? op.use_case_title ?? "Workflow unverified")}
            </div>
            <div>
              <small>Why now</small>
              {op.why_now ? display(op.why_now) : "No verified current signal."}
            </div>
          </div>
          <div className={s.reasons}>
            <div>
              <small>Best contact</small>
              <b>{sender?.name ?? "No approved sender"}</b>
              <p>{sender?.relationship_context}</p>
            </div>
            <div>
              <small>Relationship strength</small>
              {op.ranked_employees.map((e) => (
                <div className={s.relation} key={e.relationship_id}>
                  <span>{e.name}</span>
                  <div className={s.bar}>
                    {e.score != null && (
                      <div
                        style={{
                          width: e.score + "%",
                          background: e.employee_id === sender?.employee_id ? "var(--positive)" : "#87878f",
                        }}
                      />
                    )}
                  </div>
                  {e.score ?? "—"}
                </div>
              ))}
              {!op.ranked_employees.length && "No eligible connections"}
            </div>
          </div>
          <details>
            <summary>Evidence</summary>
            <div className={s.body}>
              <p>
                Evidence confidence · {Math.round(op.confidence * 100)}%. Scores are judgments, not conversion
                forecasts.
              </p>
              <details>
                <summary>Fit and timing</summary>
                {Object.entries(op.components).map(([k, v]) => (
                  <div className={s.line} key={k}>
                    <span className="capitalize">{clean(k)}</span>
                    <b>{v ?? "—"} / 100</b>
                  </div>
                ))}
                {[
                  ["Matches", op.matched],
                  ["Missing", op.missing],
                  ["Risks", op.risks],
                  ["Conflicting signals", op.contradictions],
                ].map(([label, values]) =>
                  Array.isArray(values) && values.length > 0 ? (
                    <div key={String(label)}>
                      <b>{label}</b>
                      {values.map((x) => (
                        <p key={x}>{clean(x)}</p>
                      ))}
                    </div>
                  ) : null,
                )}
                <p>Risk assessment · {clean(op.risk_diagnosis)}</p>
              </details>
              <details>
                <summary>Contact selection</summary>
                {op.ranked_employees.map((e) => (
                  <div key={e.relationship_id}>
                    <b>{e.name}</b>
                    <p>{e.relationship_context}</p>
                    {e.explanation.map((x) => (
                      <p key={x} className="capitalize">
                        {clean(x)}
                      </p>
                    ))}
                  </div>
                ))}
                {op.excluded_employees.map((e) => (
                  <div key={e.relationship_id}>
                    <b>{e.name} · unavailable</b>
                    {e.blocks.map((x) => (
                      <p key={x}>{clean(x)}</p>
                    ))}
                  </div>
                ))}
              </details>
              {network.buying_signals
                .filter((x) => op.current_signal_ids.some((id) => id === x.signal_id))
                .map((x) => (
                  <p key={x.signal_id}>
                    {x.description} · {x.source.replaceAll("_", " ")} · {x.observed_at.slice(0, 10)} ·{" "}
                    {x.evidence_quality} quality
                  </p>
                ))}
              <details>
                <summary>Source references · {op.evidence_ids.length}</summary>
                {op.evidence_ids.map((ref, i) => (
                  <p key={ref} title={ref} data-reference={ref}>
                    {ref.startsWith("profile")
                      ? "Company profile"
                      : ref.startsWith("rel")
                        ? "Professional connection"
                        : "Buying signal"}{" "}
                    · Source {i + 1}
                  </p>
                ))}
              </details>
            </div>
          </details>
          {draft && op.decision === "CONTACT" && !history.length && (
            <div className={s.composer}>
              <div className={s.line}>
                <b>
                  <small>Draft</small> {sender?.name} <span>→ {op.recipient}</span>
                </b>
                <small>{draft.approval_status}</small>
              </div>
              <textarea
                aria-label="Edit draft"
                rows={7}
                value={draft.message ?? ""}
                onChange={(e) => change({ message: e.target.value, approval_status: "pending" })}
              />
              <div className={s.actions}>
                <Button
                  size="sm"
                  disabled={!draft.message?.trim() || draft.approval_status === "approved"}
                  onClick={() => change({ approval_status: "approved" })}
                >
                  Approve locally
                </Button>
                <Button variant="ghost" size="sm" onClick={() => change({ approval_status: "rejected" })}>
                  Reject
                </Button>
                <small>Demo only · No messages sent</small>
              </div>
            </div>
          )}
          {(!draft || op.decision !== "CONTACT" || history.length > 0) && (
            <small>Demo only · No messages sent</small>
          )}
        </article>
      </div>
    </section>
  );
}
