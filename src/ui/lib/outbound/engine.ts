import { outboundPolicy as defaults, type Policy } from "../../config/outbound";
import { type Network, type Lead, type Link, type Sender, Opportunity } from "../../types/outbound";
import { FactsSchema } from "../../types/value";
import { negativeICP } from "../segmentation/negative-icp";
import v3 from "../../mocks/metrik-intelligence-v3.json";

const data = v3.data.part5;
const dedupe = <T>(a: T[]) => Array.from(new Set(a));
const age = (iso: string, now: number) => (now - Date.parse(iso)) / 86400000;
function scoreParts(parts: Record<string, number | null>, weights: Record<string, number>) {
  let value = 0,
    total = 0;
  for (const [k, v] of Object.entries(parts))
    if (v !== null) {
      value += v * weights[k];
      total += weights[k];
    }
  return total ? Math.round(value / total) : null;
}
export function similarity(p: Lead, policy: Policy = defaults) {
  const segment = data.segments.find((s) => s.segment_name === p.industry);
  const item =
    data.public_reference.use_cases.find((c) => p.relevant_use_cases?.includes(c.use_case_id)) ??
    data.public_reference.use_cases.find((c) => c.title === p.workflow);
  const sizes = segment
    ? v3.data.customers
        .filter((c) => segment.customer_ids.includes(c.customer_id))
        .flatMap((c) =>
          "company_size" in c && typeof c.company_size === "string" ? [c.company_size] : [],
        )
    : [];
  const tests: Record<keyof Policy["fit"], boolean | null> = {
    industry: segment?.rank != null ? true : null,
    size: p.company_size && sizes.length ? sizes.includes(p.company_size) : null,
    workflow: p.workflow && item ? p.workflow === item.title : null,
    need:
      p.need && item
        ? p.need
            .toLowerCase()
            .split(/\W+/)
            .some(
              (word) =>
                word.length > 4 &&
                (item.title + " " + item.suggested_workflow).toLowerCase().includes(word),
            )
        : null,
    team: p.team && item ? item.applicable_departments.includes(p.team) : null,
    integration:
      p.integrations && item?.required_integrations.length
        ? item.required_integrations.every((x) => p.integrations!.includes(x))
        : null,
    use_case:
      p.relevant_use_cases && p.industry
        ? !!item && item.applicable_industries.includes(p.industry)
        : null,
  };
  const keys = Object.keys(tests) as (keyof typeof tests)[];
  const matched = keys.filter((k) => tests[k] === true),
    missing = keys.filter((k) => tests[k] === null);
  const contradictions = keys.filter((k) => tests[k] === false).map((k) => k + " mismatch");
  const fit = scoreParts(
    Object.fromEntries(keys.map((k) => [k, tests[k] === null ? null : tests[k] ? 100 : 0])),
    policy.fit,
  );
  const ids = segment?.customer_ids ?? [];
  const patterns = data.success_patterns.filter((s) =>
    s.example_customer_ids.some((x) => ids.includes(x)),
  );
  return {
    fit,
    matched,
    missing,
    contradictions,
    segment_id: segment?.segment_id ?? null,
    comparable_customer_ids: dedupe(
      patterns.flatMap((s) => s.example_customer_ids.filter((x) => ids.includes(x))),
    ),
    pattern_ids: patterns.map((s) => s.pattern_id),
    use_case_id: item?.use_case_id ?? null,
    use_case_title: item?.title ?? null,
    precedent_ids: item?.supporting_evidence_ids ?? [],
  };
}
export function relationship(link: Link, s: Sender, p: Lead, now: number, policy: Policy = defaults) {
  const blocks: string[] = [],
    missing: string[] = [];
  if (!s.active || s.availability === "unavailable") blocks.push("Employee unavailable");
  if (!s.network_authorised || !link.permitted || !p.permission) blocks.push("Permission unavailable");
  if (p.owner_id && p.owner_id !== s.employee_id) blocks.push("Different existing owner");
  if (!s.display_name || !link.evidence_ids.length || !link.relationship_context)
    blocks.push("Unverified connection");
  const days = link.last_interaction ? age(link.last_interaction, now) : null;
  if (days !== null && days < 0) blocks.push("Invalid interaction date");
  const factors = {
    type: link.relationship_type === "unknown" ? null : policy.type[link.relationship_type],
    collaboration: link.collaborated === null ? null : link.collaborated ? 20 : 0,
    recency: days === null ? null : days <= policy.daysRecent ? 20 : days <= policy.daysKnown ? 10 : 0,
    relevance: link.relevant === null ? null : link.relevant ? 15 : 0,
    introduction: link.introduction === null ? null : link.introduction ? 10 : 0,
    availability: s.availability === "available" ? 10 : s.availability === "limited" ? 4 : 0,
  };
  for (const [key, value] of Object.entries(factors)) if (value === null) missing.push(key);
  const score = missing.length
    ? null
    : Object.values(factors).reduce<number>((sum, x) => sum + Number(x), 0);
  if (score === null) blocks.push("Incomplete relationship evidence");
  return {
    employee_id: s.employee_id,
    name: s.display_name,
    relationship_id: link.relationship_id,
    relationship_context: link.relationship_context,
    score,
    eligible: !blocks.length,
    explanation: Object.entries(factors).map(([k, v]) => k + " " + (v ?? "unknown")),
    missing,
    blocks,
    evidence_ids: link.evidence_ids,
  };
}
export function evaluate(d: Network, p: Lead, now: number, policy: Policy = defaults): Opportunity {
  const id = p.prospect_id;
  const proof = new Set(
    d.evidence
      .filter(
        (e) => e.prospect_id === id && e.data_origin === "synthetic" && Date.parse(e.observed_at) <= now,
      )
      .map((e) => e.evidence_id),
  );
  const valid = (ids: string[]) => ids.length > 0 && ids.every((x) => proof.has(x));
  const { fit, ...match } = similarity(p, policy);
  const employees = d.relationships
    .filter((x) => x.prospect_id === id)
    .flatMap((l) => {
      const e = d.employees.find((x) => x.employee_id === l.employee_id);
      return e
        ? [relationship(valid(l.evidence_ids) ? l : { ...l, evidence_ids: [] }, e, p, now, policy)]
        : [];
    })
    .sort((a, b) => (b.score ?? -1) - (a.score ?? -1) || a.employee_id.localeCompare(b.employee_id));
  const ranked_employees = employees.filter((e) => e.eligible),
    excluded_employees = employees.filter((e) => !e.eligible);
  const best = ranked_employees[0] ?? null;
  const events = d.buying_signals
    .filter((s) => s.prospect_id === id)
    .sort((a, b) => a.signal_id.localeCompare(b.signal_id));
  const supported = events.filter(
    (s) =>
      s.source.trim() &&
      s.data_origin === "synthetic" &&
      p.external_signal_ids.includes(s.signal_id) &&
      s.evidence_quality &&
      valid(s.evidence_ids) &&
      s.expires_at &&
      Date.parse(s.expires_at) > now &&
      Date.parse(s.observed_at) <= now &&
      Date.parse(s.detected_at) <= now &&
      ["reported", "observed"].includes(s.claim_status),
  );
  const current = supported
    .filter((s) => !s.conflicting)
    .sort(
      (a, b) =>
        b.relevance - a.relevance ||
        Date.parse(b.observed_at) - Date.parse(a.observed_at) ||
        a.signal_id.localeCompare(b.signal_id),
    );
  const event = current[0];
  const current_signal_ids = current.map((s) => s.signal_id);
  const components = {
    fit,
    relationship: best?.score ?? null,
    signal: event?.relevance ?? null,
    commercial: p.potential,
    timing: event
      ? Math.round(
          (100 * (Date.parse(event.expires_at!) - now)) /
            (Date.parse(event.expires_at!) - Date.parse(event.observed_at)),
        )
      : null,
  };
  const risks = dedupe(p.risks);
  const mismatch = risks.some((k) => ["capability", "unsupported", "incompatible"].includes(k));
  const diagnosis = negativeICP(
    FactsSchema.parse({
      customer_id: id,
      dataset_scope: "preview_v2",
      fit_confirmed: risks.includes("incompatible"),
      blockers: risks.filter((k) => k === "capability" || k === "unsupported"),
      incomplete_onboarding: risks.includes("onboarding"),
      evidence_ids: p.evidence_ids,
    }),
  );
  const risk_adjustment = Math.min(
    100,
    risks.reduce((n, k) => n + policy.risks[k], 0),
  );
  const raw = scoreParts(components, policy.weights),
    score = raw === null || fit === null ? null : Math.max(0, raw - risk_adjustment);
  const coverage = 1 - match.missing.length / Object.keys(policy.fit).length;
  const quality =
    event?.evidence_quality === "high"
      ? 1
      : event?.evidence_quality === "medium"
        ? 0.75
        : event?.evidence_quality === "low"
          ? 0.35
          : 0;
  const confidence =
    Math.round(100 * coverage * quality * (valid(p.evidence_ids) && best ? 1 : 0)) / 100;
  const missing = [
    ...match.missing,
    ...Object.entries(components)
      .filter(([, v]) => v === null)
      .map(([k]) => k),
  ];
  const contradictions = [
    ...match.contradictions,
    ...supported.filter((s) => s.conflicting).map((s) => s.description),
  ];
  const blocked: string[] = [],
    investigate: string[] = [],
    monitor: string[] = [];
  const history = d.outreach.filter(
    (o) =>
      o.prospect_id === id ||
      d.prospects.some(
        (other) =>
          other.prospect_id === o.prospect_id && p.company_id && p.company_id === other.company_id,
      ),
  );
  if (p.permission === false || p.contact_status === "do_not_contact")
    blocked.push("Explicit contact restriction");
  if (p.customer_conflict) blocked.push("Existing customer ownership conflict");
  if (
    history.some((o) => o.sent_at || ["sent", "delivered"].includes(o.delivery_status)) ||
    ["responded", "contacted"].includes(p.contact_status)
  )
    blocked.push("Already contacted");
  if (
    history.some((o) => ["draft", "queued"].includes(o.delivery_status)) ||
    p.contact_status === "pending"
  )
    blocked.push("Existing outreach is active");
  if (
    d.prospects.some(
      (other) =>
        other.prospect_id !== id &&
        other.company_id === p.company_id &&
        (other.customer_conflict || (other.owner_id && other.owner_id !== best?.employee_id)),
    )
  )
    blocked.push("Conflicting company ownership");
  if (!p.identity_verified || !p.display_name || !p.company_id) investigate.push("Verify identity");
  if (p.permission === null || p.customer_conflict === null || p.contact_status === "unknown")
    investigate.push("Confirm permission and ownership");
  if (
    !valid(p.evidence_ids) ||
    !match.use_case_id ||
    !match.precedent_ids.length ||
    fit === null ||
    p.potential === null ||
    coverage < policy.minCoverage
  )
    investigate.push("Incomplete fit evidence");
  if (!best || best.score === null || best.score < policy.minRelationship)
    investigate.push("No sufficiently supported, available sender");
  if (contradictions.length) investigate.push("Resolve contradictory evidence");
  if (mismatch) investigate.push("Check mandatory product requirements");
  if (risks.includes("onboarding")) investigate.push("Confirm an implementation owner");
  if (risks.includes("inefficiency"))
    investigate.push("Check expected workload before proposing automation");
  if (!event) monitor.push("No supported current buying signal");
  else if (event.relevance < policy.minSignal || confidence < policy.minCoverage)
    investigate.push("Weak signal evidence");
  if (score === null || score < policy.minScore || (fit !== null && fit < policy.minFit))
    monitor.push("Below contact threshold");
  const decision = blocked.length
    ? "DO_NOT_CONTACT"
    : investigate.length
      ? "INVESTIGATE"
      : monitor.length
        ? "MONITOR"
        : "CONTACT";
  const reasons = [...blocked, ...investigate, ...monitor];
  if (!reasons.length)
    reasons.push(
      "Matched " +
        match.matched.join(", ") +
        ". " +
        event.description +
        " " +
        best.name +
        " — " +
        best.relationship_context,
    );
  const evidence_ids = dedupe([
    ...p.evidence_ids,
    ...supported.flatMap((s) => s.evidence_ids),
    ...(best?.evidence_ids ?? []),
    ...history.flatMap((o) => o.evidence_ids),
  ]).filter((x) => proof.has(x));
  const recommended_sender = decision === "CONTACT" ? best : null;
  return Opportunity.parse({
    ...match,
    missing,
    contradictions,
    prospect_id: id,
    recipient: p.display_name,
    company_name: p.company_name,
    data_origin: "synthetic",
    score,
    confidence,
    components,
    risks,
    risk_adjustment,
    risk_diagnosis: diagnosis.classification,
    ranked_employees,
    excluded_employees,
    recommended_sender,
    current_signal_ids,
    ignored_signal_ids: events
      .filter((s) => !current_signal_ids.includes(s.signal_id))
      .map((s) => s.signal_id),
    why_now: event?.description ?? null,
    decision,
    reasons,
    evidence_ids,
    recommendation: {
      recommendation_id: "out_" + id,
      customer_id: null,
      prospect_id: id,
      assigned_employee_id: recommended_sender?.employee_id ?? null,
      action: decision,
      priority: decision === "CONTACT" ? "high" : decision === "INVESTIGATE" ? "medium" : "low",
      reasoning: reasons.join(". "),
      supporting_signal_ids: current_signal_ids,
      evidence_ids,
      confidence,
      expected_outcome: null,
      limitations: [
        "Synthetic heuristic. Public workflow matches are suggestions. Small cohorts do not establish likelihood.",
      ],
      approval_required: decision === "CONTACT",
      approval_status: decision === "CONTACT" ? "pending" : "not_required",
      created_at: new Date(now).toISOString(),
      data_origin: "synthetic",
    },
  });
}
export function rank(d: Network, now: number, policy: Policy = defaults) {
  const order = { CONTACT: 0, INVESTIGATE: 1, MONITOR: 2, DO_NOT_CONTACT: 3 };
  return d.prospects
    .map((p) => evaluate(d, p, now, policy))
    .sort(
      (a, b) =>
        order[a.decision] - order[b.decision] ||
        (b.score ?? -1) - (a.score ?? -1) ||
        a.prospect_id.localeCompare(b.prospect_id),
    );
}
