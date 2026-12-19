import { shortlist } from "./portfolio-questions";
import { z } from "zod";
import { measurements, type Fact } from "./facts";
import { tool } from "ai";
import { Ref, type Activity, type Turn } from "@/types/chat";
import { skills, loadSkill } from "./skill-registry";
import { account, customers, contrast, recurring } from "./tools/accounts";
import { traverse, brain } from "./tools/graph";
import * as kb from "../knowledge/part5/tools";
import { references } from "./citations";
import { metrikDemoV2 } from "@/mocks/preview-v2";

import { OutboundInput, investigate } from "../outbound/analyst";
const query = z.string().trim().min(1).max(100);
const schemas = {
  outbound: OutboundInput,
  library: z.strictObject({ op: z.enum(["manifest", "skills", "load"]), name: Ref.optional() }),
  accounts: z.strictObject({
    op: z.enum([
      "search",
      "profile",
      "history",
      "signals",
      "recommendations",
      "evidence",
      "finance",
      "usage",
      "value",
      "workflows",
      "compare",
      "contrast",
      "priorities",
    ]),
    id: Ref.optional(),
    other_id: Ref.optional(),
    query: query.optional(),
  }),
  portfolio: z.strictObject({
    op: z.enum([
      "leaders",
      "losses",
      "expansion",
      "checkins",
      "mrr",
      "reverse",
      "negative",
      "success",
      "segment",
    ]),
    id: Ref.optional(),
    industry: query.optional(),
  }),
  research: z.strictObject({
    op: z.enum(["search", "evidence", "related", "stay", "leave", "cases", "companies"]),
    id: Ref.optional(),
    query: query.optional(),
  }),
  graph: z.strictObject({ key: query, depth: z.int().min(0).max(2).optional() }),
  simulate: z.strictObject({
    id: Ref.optional(),
    target_users: z.int().min(0).max(1000000).optional(),
    optimization_percent: z.number().min(0).max(100).optional(),
  }),
};
type Name = keyof typeof schemas;
const descriptions = {
  outbound:
    "Preview only. Find targets, prospect or sender by company query or prospect id, similar leads, avoid, contacted, draft an unsent introduction or retrieve neighbors by id.",
  library: "Read scoped manifest, list skills or load one trusted skill by name.",
  accounts:
    "Search by query, use id or selected customer. history includes timeline. usage covers credit efficiency and intent vs reality. value includes matrix and time to value. compare id and other_id. contrast finds equal credit spend with different outcomes. priorities lists high priority recommendations.",
  portfolio:
    "For preview accounts use leaders for highest monthly contribution, losses for negative contribution, expansion for existing growth recommendations, checkins for priority customers. Active MRR, reverse or negative ICP, success patterns, or a segment by id. Optional industry.",
  research:
    "Search scoped evidence by short keyword query, fetch evidence or related claims by id. Public scope includes stay, leave, companies and cases.",
  graph:
    "Find scoped nodes by evidence ID, account ID, node ID or label. Depth 0 for lookup, 1 or 2 for neighbors.",
  simulate:
    "Hypothetical capacity. Default target is expected users. Give optimization_percent as 0 to 100.",
};
export function registry(turn: Turn, emit: (event: Activity) => void, signal: AbortSignal) {
  if (turn.mode !== "internal_analyst") throw Error("Analyst access denied");
  const scope = turn.dataset_scope,
    refs = references(scope);
  const { cite, action, evidence } = refs;
  const facts: Fact[] = [];
  const cache = new Map<string, ReturnType<typeof run>>();
  const loaded = new Set<string>(),
    seen = new Set<string>();
  const supported = new Set<string>();
  let calls = 0,
    grounded = false,
    failed = false,
    selected = turn.selected_customer_id;
  const limitations =
    scope === "public_research"
      ? "Reports only. No private outcomes, churn rates or ROI."
      : scope === "preview_v2"
        ? "Synthetic. Preview costs include only infrastructure and support. No verified ROI."
        : "Synthetic. Missing values are unknown.";
  function read(name: Name, input: unknown): unknown[] {
    switch (name) {
      case "outbound":
        return investigate(turn, input, refs);
      case "library": {
        const { op, name: n } = schemas.library.parse(input);
        if (op === "skills") return skills;
        if (op === "load") {
          if (!n || loaded.size >= 2) throw Error();
          const text = loadSkill(n);
          loaded.add(n);
          return [{ trusted_skill: text }];
        }
        if (scope === "preview_v2")
          return [
            { customers: customers(scope).length, evidence: metrikDemoV2.data.evidence.length },
          ];
        const m = brain(scope).getManifest();
        return [
          {
            sources: m.total_sources,
            evidence: m.total_evidence,
            topics: m.available_topics.slice(0, 16),
            customers: customers(scope).length,
          },
        ];
      }
      case "accounts": {
        const { op, id = selected, other_id, query: q } = schemas.accounts.parse(input);
        if (op === "search") {
          const found = customers(scope)
            .filter(
              (c) =>
                !q ||
                [c.customer_id, c.display_name, c.industry].some((v) =>
                  v?.toLowerCase().includes(q.toLowerCase()),
                ),
            )
            .slice(0, 6);
          for (const c of found)
            cite("customer", c.customer_id, c.display_name, "Customer directory", c.customer_id);
          if (found.length === 1) selected = found[0].customer_id;
          return found;
        }
        if (op === "priorities") {
          const rows = customers(scope)
            .flatMap((c) =>
              account(scope, c.customer_id).recommendations.map((r) => ({
                customer_id: c.customer_id,
                name: c.display_name,
                action: r.action,
                priority: r.priority,
                reasoning: r.reasoning,
                recommendation_id: r.recommendation_id,
              })),
            )
            .filter((r) => r.priority === "high" && r.action !== "DO_NOT_CONTACT")
            .slice(0, 5);
          for (const r of rows) {
            cite("recommendation", r.recommendation_id, r.name, r.reasoning, r.customer_id);
            action("REVIEW_RECOMMENDATION", "Review recommendation", [
              r.customer_id,
              r.recommendation_id,
            ]);
          }
          return rows;
        }
        if (op === "contrast" || op === "compare") {
          const pair =
            op === "contrast"
              ? contrast(scope)
              : [
                  account(scope, Ref.parse(id)).metrics,
                  account(scope, Ref.parse(other_id)).metrics,
                ];
          if (pair.length && pair[0].customer_id === pair[1].customer_id) throw Error();
          for (const r of pair)
            cite("usage", r.customer_id, r.name, "Usage comparison", r.customer_id);
          if (pair.length)
            action(
              "COMPARE_CUSTOMERS",
              "Compare customers",
              pair.map((r) => r.customer_id),
            );
          return pair;
        }
        if (!id) throw Error();
        const a = account(scope, id),
          result = a.read(op);
        selected = id;
        cite(op, id, a.metrics.name, op === "finance" ? limitations : "Account " + op, id);
        action("VIEW_CUSTOMER", "View customer", [id]);
        if (op === "workflows") {
          action("VIEW_WORKFLOWS", "View workflows", [id]);
          for (const w of result as ReturnType<typeof kb.getRecommendedWorkflows>)
            for (const e of w.supporting_evidence_ids.slice(0, 2)) evidence(e, "public_research");
        }
        if (op === "evidence") return a.metrics.evidence_ids.slice(0, 6).map((e) => evidence(e));
        if (op === "history" && Array.isArray(result))
          for (const e of result) {
            if (typeof e === "object" && "event_id" in e)
              cite("timeline", e.event_id, a.metrics.name, e.summary, id);
            else if (typeof e === "object" && "date" in e)
              cite("timeline", [id, e.date, e.type].join("/"), a.metrics.name, e.description, id);
          }
        if (op === "recommendations")
          for (const r of a.recommendations.slice(0, 4)) {
            action("REVIEW_RECOMMENDATION", "Review recommendation", [id, r.recommendation_id]);
            if (
              ["EXPAND", "RECOVER", "RETAIN", "ONBOARD", "OPTIMISE"].includes(r.action) &&
              !a.recommendations.some((x) => x.action === "DO_NOT_CONTACT")
            )
              action("DRAFT_OUTREACH", "Prepare a draft", [id, r.recommendation_id]);
          }
        return Array.isArray(result) ? result : [result];
      }
      case "simulate": {
        const x = schemas.simulate.parse(input),
          id = Ref.parse(x.id ?? selected);
        const a = account(scope, id),
          result = a.project(x.target_users, x.optimization_percent ?? 0);
        selected = id;
        cite(
          "simulation",
          [id, result.target_active_users, result.optimization_percent].join("/"),
          a.metrics.name,
          "Hypothetical linear capacity projection",
          id,
        );
        action("OPEN_SIMULATOR", "Open simulator", [id]);
        return [result];
      }
      case "portfolio": {
        const { op, id, industry } = schemas.portfolio.parse(input),
          f = { scope, industry, limit: 6 };
        if (op === "leaders" || op === "losses" || op === "expansion" || op === "checkins") {
          if (scope !== "preview_v2" || turn.mode !== "internal_analyst" || industry || id)
            return [];
          const rows = shortlist(op);
          for (const row of rows) {
            const key = row.customer_id;
            cite(
              "financial",
              key,
              row.name ?? key,
              "Monthly contribution after infrastructure and support costs",
              key,
            );
            action("VIEW_CUSTOMER", "View customer", [key]);
            if ((op === "expansion" || op === "checkins") && row.recommendation)
              cite(
                "recommendation",
                row.recommendation.recommendation_id,
                row.name ?? key,
                row.recommendation.reasoning ?? "Review recommendation",
                key,
              );
          }
          return rows;
        }
        if (op === "mrr") {
          if (scope === "public_research") return [];
          const row = recurring(scope);
          cite(
            "financial",
            "active_mrr",
            "Active monthly revenue",
            "Historical cancelled payments excluded",
          );
          return [row];
        }
        if (op === "negative" || op === "success") {
          const rows = op === "negative" ? kb.getNegativeICP(f) : kb.getSuccessPatterns(f);
          for (const r of rows)
            cite(op, "customer_id" in r ? r.customer_id : r.pattern_id, op, limitations);
          return rows;
        }
        const rows =
          op === "segment"
            ? [kb.getSegmentById(Ref.parse(id ?? turn.selected_segment_id), scope)]
            : kb.getReverseICP(f);
        for (const r of rows) {
          cite("segment", r.segment_id, r.segment_name, r.limitations?.join(" ") ?? limitations);
          action("VIEW_SEGMENT", "View segment", [r.segment_id]);
        }
        return rows;
      }
      case "graph": {
        const { key, depth } = schemas.graph.parse(input);
        const rows = traverse(scope, key, depth ?? 1);
        for (const r of rows) cite("node", r.node_id, r.label, r.summary ?? r.type);
        return rows;
      }
      case "research": {
        const { op, id, query: q } = schemas.research.parse(input);
        if (op === "evidence") {
          const ref = Ref.parse(id),
            record = evidence(ref);
          if (scope === "preview_v2") return [record];
          const doc = brain(scope).getEvidenceById(ref);
          return [
            {
              ...record,
              source: brain(scope).getSourceById(doc.source_id),
              claim_status: doc.claim_status,
              observed_at: doc.observed_at,
              quality: doc.evidence_quality,
              contradictions: doc.contradicting_evidence_ids.slice(0, 4),
              excerpt: doc.supporting_excerpt?.slice(0, 500),
            },
          ];
        }
        if (op === "search" || op === "related") {
          if (scope === "preview_v2") {
            const all = metrikDemoV2.data.evidence;
            const target = op === "related" ? all.find((e) => e.evidence_id === id) : null;
            return all
              .filter((e) =>
                op === "related"
                  ? target && e.customer_id === target.customer_id && e.evidence_id !== id
                  : e.claim.toLowerCase().includes(query.parse(q).toLowerCase()),
              )
              .slice(0, 5)
              .map((e) => evidence(e.evidence_id));
          }
          const b = brain(scope);
          const rows =
            op === "search"
              ? b.searchEvidence(query.parse(q), { data_origin: scope, limit: 5 })
              : b.getRelatedEvidence(Ref.parse(id), { limit: 5 });
          return rows.items.map(({ evidence: e }) => ({
            ...evidence(e.evidence_id),
            sentiment: e.sentiment,
            contradictions: e.contradicting_evidence_ids.slice(0, 4),
            quality: e.evidence_quality,
          }));
        }
        if (scope !== "public_research") return [];
        if (op === "companies") {
          const rows = kb.getCandidateCompanies().slice(0, 6);
          for (const r of rows) for (const e of r.evidence_ids.slice(0, 1)) evidence(e);
          return rows;
        }
        const f = { scope, limit: 5, id };
        const rows =
          op === "stay"
            ? kb.getReasonsToStay(f)
            : op === "leave"
              ? kb.getReasonsToLeave(f)
              : kb.getUseCases(f);
        for (const r of rows) for (const e of r.supporting_evidence_ids.slice(0, 3)) evidence(e);
        return rows;
      }
    }
  }
  function run(
    name: Name,
    input: unknown,
  ): {
    dataset_scope: Turn["dataset_scope"];
    records: unknown[];
    limitations: string;
    error?: string;
    truncated: boolean;
  } {
    signal.throwIfAborted();
    if (++calls > 10) throw Error("Tool limit");
    const start = Date.now(),
      op = schemas[name].safeParse(input);
    const label = op.success && "op" in op.data ? op.data.op : name;
    const event: Activity = {
      event_id: crypto.randomUUID(),
      tool_name: name,
      display_label:
        (
          {
            simulate: "Calculate hypothetical capacity",
            load: "Load investigation skill",
            usage: "Check adoption and credit efficiency",
            mrr: "Calculate active monthly revenue",
            graph: "Explore connected records",
            leaders: "Compare active account contributions",
            losses: "Check negative contributions",
            expansion: "Review growth opportunities",
            checkins: "Review priority accounts",
            contrast: "Compare usage outcomes",
            leave: "Check reasons to leave",
            stay: "Check reasons to stay",
          } as Record<string, string>
        )[label] ?? "Read " + label.replaceAll("_", " "),
      status: "running",
      started_at: new Date(start).toISOString(),
      duration_ms: null,
      completed_at: null,
      result_count: null,
      dataset_scope: scope,
      evidence_ids: [],
    };
    if (
      op.success &&
      name === "library" &&
      "name" in op.data &&
      skills.some((s) => "name" in op.data && s.name === op.data.name)
    )
      event.display_label = "Load " + op.data.name!.replaceAll("_", " ") + " skill";
    emit({ ...event });
    const before = refs.citations.size;
    try {
      if (!op.success) throw Error();
      const key =
        name +
        JSON.stringify(op.data) +
        ((name === "accounts" || name === "simulate") && !("id" in op.data)
          ? (selected ?? "")
          : "");
      if (cache.has(key)) {
        event.status = "completed";
        event.result_count = cache.get(key)!.records.length;
        event.display_label = "Reused " + label;
        return cache.get(key)!;
      }
      if (seen.has(key)) throw Error();
      seen.add(key);
      const rows = read(name, op.data);
      const records: unknown[] = [];
      for (const r of rows) {
        if (JSON.stringify([...records, r]).length > 12000) break;
        records.push(r);
      }
      if (rows.length && !records.length) throw Error();
      if (records.length && name !== "library") {
        grounded = true;
        if (
          (name === "accounts" && label !== "search" && label !== "priorities") ||
          name === "simulate"
        ) {
          for (const c of [...refs.citations.values()].slice(before))
            if (c.customer_id) supported.add(c.customer_id);
          if (selected && label !== "compare" && label !== "contrast") supported.add(selected);
        }
      }
      for (const row of records) {
        if (!row || typeof row !== "object") continue;
        const data = row as Record<string, unknown>;
        const ref = String(
          data.customer_id ??
            data.segment_id ??
            data.prospect_id ??
            [...refs.citations.values()][before]?.record_ref ??
            "",
        );
        if (!ref) continue;
        const basis = name + " " + label;
        facts.push(...measurements(row, ref, basis, limitations));
        if (data.preview)
          facts.push(
            ...measurements(
              data.preview,
              ref,
              "subscription less infrastructure and support",
              limitations,
            ),
          );
      }
      event.status = "completed";
      event.result_count = records.length;
      event.evidence_ids = [...refs.citations.values()]
        .slice(before)
        .flatMap((c) => (c.evidence_id ? [c.evidence_id] : []));
      const result = {
        dataset_scope: scope,
        records,
        limitations,
        truncated: records.length < rows.length,
      };
      cache.set(key, result);
      return result;
    } catch {
      failed = true;
      event.status = "failed";
      return {
        dataset_scope: scope,
        records: [],
        limitations,
        error: "Invalid, repeated or unavailable lookup in selected dataset.",
        truncated: false,
      };
    } finally {
      emit({ ...event, completed_at: new Date().toISOString(), duration_ms: Date.now() - start });
    }
  }
  function make<N extends Name>(name: N) {
    return tool({
      description: descriptions[name],
      inputSchema: schemas[name] as unknown as z.ZodType<z.infer<(typeof schemas)[N]>>,
      strict: false,
      execute: async (input) => {
        const startFacts = facts.length;
        if (name === "simulate") {
          const x = schemas.simulate.parse(input);
          const question = turn.messages.at(-1)!.content;
          // Full adoption does not imply a reduction in usage per person.
          const explicit = Array.from(question.matchAll(/(\d+(?:\.\d+)?)\s*(?:%|percent)/gi)).some(
            (m) => Number(m[1]) === x.optimization_percent,
          );
          const simulation = run(name, {
            ...x,
            optimization_percent:
              explicit && /optim|efficien|reduc|sav|less|cut/i.test(question)
                ? x.optimization_percent
                : 0,
          });
          return { ...simulation, verified_measurements: facts.slice(startFacts) };
        }
        const result = {
          ...run(name, input),
          verified_measurements: facts.slice(startFacts, startFacts + 32),
        };
        if (
          name !== "accounts" ||
          scope !== "preview_v2" ||
          schemas.accounts.parse(input).op !== "finance"
        )
          return result;
        // Format at the model boundary only. Ledger and deterministic tools retain integer cents.
        const usd = (v: number | null) =>
          v == null
            ? null
            : new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(
                v / 100,
              );
        return {
          ...result,
          records: result.records.map((row) =>
            JSON.parse(
              JSON.stringify(row, (key, value) =>
                ["subscription_revenue", "contribution"].includes(key) ? usd(value) : value,
              ),
            ),
          ),
        };
      },
    });
  }
  return {
    run,
    refs,
    supported,
    facts,
    get grounded() {
      return grounded;
    },
    get failed() {
      return failed;
    },
    get selected() {
      return selected;
    },
    tools: {
      ...(scope === "preview_v2" ? { outbound: make("outbound") } : {}),
      library: make("library"),
      accounts: make("accounts"),
      portfolio: make("portfolio"),
      research: make("research"),
      graph: make("graph"),
      simulate: make("simulate"),
    },
  };
}
export type Registry = ReturnType<typeof registry>;
