import { z } from "zod";
import type { Turn } from "../../types/chat";
import { EntityIdSchema } from "../../types/common";
import { localStore, type Store } from "./store";
import { neighbors } from "./knowledge";
import { draft } from "./draft";
import type { references } from "../agents/citations";
import { getSupportingEvidence } from "../knowledge/part5/tools";

export const OutboundInput = z.strictObject({
  op: z.enum([
    "targets",
    "prospect",
    "sender",
    "similar",
    "avoid",
    "contacted",
    "draft",
    "neighbors",
  ]),
  id: EntityIdSchema.optional(),
  query: z.string().trim().min(2).max(80).optional(),
});
export function investigate(
  turn: Turn,
  input: unknown,
  refs: ReturnType<typeof references>,
  supplied?: Store,
) {
  if (turn.mode !== "internal_analyst" || turn.dataset_scope !== "preview_v2")
    throw Error("Outbound restricted");
  const { op, id, query } = OutboundInput.parse(input);
  const store = supplied ?? localStore();
  if (op === "neighbors") {
    const rows = neighbors(EntityIdSchema.parse(id), 2);
    for (const r of rows) refs.cite(r.kind, r.id, r.label, "Synthetic snapshot link");
    return rows;
  }
  const state = store.state();
  let rows = id
    ? state.prospects
        .filter((p) => p.prospect_id === id)
        .map((p) => store.detail(p.prospect_id, state).opportunity)
    : store.ranked();

  if (query) rows = rows.filter((o) => o.company_name.toLowerCase().includes(query.toLowerCase()));
  if (op === "targets" || op === "draft" || (op === "sender" && !id && !query))
    rows = rows.filter((o) => o.decision === "CONTACT");
  if (op === "avoid") rows = rows.filter((o) => o.decision === "DO_NOT_CONTACT");
  if (op === "contacted")
    rows = rows.filter((o) =>
      state.outreach.some((x) => x.prospect_id === o.prospect_id && x.sent_at),
    );
  if (op === "similar")
    rows = rows
      .filter((o) => o.matched.includes("industry"))
      .sort((a, b) => (b.components.fit ?? -1) - (a.components.fit ?? -1));
  if (op === "draft" && query && rows.length !== 1) return [];
  return rows
    .slice(0, op === "draft" || op === "sender" ? 1 : op === "contacted" || op === "avoid" ? 15 : 5)
    .map((o) => {
      const p = o.prospect_id,
        s = o.recommended_sender;
      refs.cite("prospect", p, o.company_name, o.reasons.join(". "));
      refs.action("VIEW_PROSPECT", "Review " + o.company_name, [p]);
      if (s)
        refs.action("DRAFT_OUTREACH", "Preview introduction", [
          p,
          s.employee_id,
          o.recommendation.recommendation_id,
        ]);
      const evidence = state.evidence.filter((e) => o.evidence_ids.includes(e.evidence_id));
      for (const e of evidence.slice(0, op === "contacted" || op === "avoid" ? 1 : 4))
        refs.cite(
          "synthetic_evidence",
          e.evidence_id,
          e.source,
          e.claim,
          undefined,
          "preview_v2",
          e.evidence_id,
        );
      const links =
        op === "sender"
          ? state.relationships
              .filter((x) => x.prospect_id === p)
              .slice(0, 5)
              .map((x) => {
                const employee = state.employees.find((e) => e.employee_id === x.employee_id);
                for (const ref of x.evidence_ids) {
                  const e = state.evidence.find((e) => e.evidence_id === ref);
                  if (e)
                    refs.cite(
                      "synthetic_evidence",
                      ref,
                      e.source,
                      e.claim,
                      undefined,
                      "preview_v2",
                      ref,
                    );
                }
                return (
                  (employee?.display_name ?? "Unknown employee") +
                  " — " +
                  (x.relationship_context ?? "depth unknown") +
                  " Last interaction " +
                  (x.last_interaction?.slice(0, 10) ?? "unknown") +
                  ". " +
                  (o.ranked_employees.some((e) => e.employee_id === x.employee_id)
                    ? "Eligible relationship."
                    : "Ineligible for this opportunity.")
                );
              })
          : [];
      const previous = state.outreach
        .filter((h) => h.prospect_id === p)
        .map((h) => ({
          outreach_id: h.outreach_id,
          employee_id: h.employee_id,
          sent_at: h.sent_at,
          status: h.delivery_status,
        }));
      if (op === "contacted" || op === "sender")
        for (const h of previous)
          refs.cite("outreach", h.outreach_id, o.company_name, h.status + " " + (h.sent_at ?? ""));
      if (op === "contacted" || op === "avoid")
        return {
          prospect_id: p,
          company: o.company_name,
          decision: o.decision,
          reason: o.reasons.join(". "),
          previous,
        };
      if (o.precedent_ids.length) {
        const [e] = getSupportingEvidence(o.precedent_ids.slice(0, 1), "public_research");
        refs.cite(
          "public_precedent",
          e.evidence_id,
          o.use_case_title!,
          "Public workflow example only",
          undefined,
          "public_research",
          e.evidence_id,
          e.url,
        );
      }
      return {
        prospect_id: p,
        company: o.company_name,
        decision: o.decision,
        reason: o.reasons.join(". "),
        score: o.score,
        fit: o.components.fit,
        matched: o.matched,
        missing: o.missing,
        confidence: o.confidence,
        risks: o.risks,
        segment: o.segment_id,
        why_now: o.why_now,
        sender: s?.name ?? null,
        relationship: s?.relationship_context ?? null,
        links,
        employees:
          op === "sender"
            ? o.ranked_employees.map((e) => ({
                name: e.name,
                score: e.score,
                explanation: e.explanation,
              }))
            : undefined,
        workflow: o.use_case_title,
        evidence_ids: o.evidence_ids,
        previous,
        draft: op === "draft" ? draft(o).message : undefined,
      };
    });
}
export function outreachIntent(q: string) {
  if (/draft.*(intro|outreach|prospect)/i.test(q)) return "draft";
  if (/already.*contact|contacted|outreach history/i.test(q)) return "contacted";
  if (/avoid contact|avoid approaching|not contact|restricted prospect/i.test(q)) return "avoid";
  if (/who.*contact today|approach today|best prospect|top prospect/i.test(q)) return "targets";
  if (/employee.*(introduce|approach|contact)|who should introduce|best sender/i.test(q))
    return "sender";
  if (/prospect|compan/i.test(q) && /resemble|similar/i.test(q)) return "similar";
  if (/contact|approach|reach out/i.test(q) && /employee|sender|who|again/i.test(q))
    return "sender";
  if (/prospect|outbound|buying signal|\bP\d+\b/i.test(q)) return "prospect";
}
export function outboundAnswer(turn: Turn, run: (input: unknown) => unknown[]) {
  const q = turn.messages.at(-1)!.content,
    op = outreachIntent(q);
  if (!op || turn.mode !== "internal_analyst" || turn.dataset_scope !== "preview_v2") return;
  const leads = localStore().state().prospects;
  const lookup = (text: string) =>
    leads.find(
      (p) =>
        text.toLowerCase().includes(p.company_name.toLowerCase()) ||
        text.toUpperCase().split(/\W/).includes(p.prospect_id),
    );
  const target =
    lookup(q) ??
    (/\b(this|that|them|they|their|it)\b/i.test(q)
      ? turn.messages
          .slice(0, -1)
          .reverse()
          .map((m) => lookup(m.content))
          .find(Boolean)
      : undefined);
  if (!target && (op === "prospect" || (op === "draft" && !/best prospect|top prospect/i.test(q))))
    return "Which prospect should I review? Please specify the company or prospect ID.";
  const id =
    q.match(/\bP\d+\b/i)?.[0].toUpperCase() ??
    (["draft", "sender", "prospect"].includes(op) && !/best prospect/i.test(q)
      ? target?.prospect_id
      : undefined);
  const rows = run({ op, id }) as ReturnType<typeof investigate>;
  if (!rows.length)
    return "No eligible match. Check the prospect ID, permissions and existing outreach.";
  return rows
    .map((r) => {
      if (!("company" in r)) return "";
      if ("draft" in r && r.draft)
        return "Unsent preview for human approval from " + r.sender + " — " + r.draft;
      const detail =
        "sender" in r && r.sender ? " Suggested sender " + r.sender + ". " + r.workflow + "." : "";
      return (
        r.company +
        " — " +
        r.decision +
        ". " +
        r.reason +
        ("links" in r && r.links?.length
          ? " " +
            r.links.join(" ") +
            " " +
            r.previous
              .map((h) =>
                h.sent_at
                  ? "Previously sent " + h.sent_at.slice(0, 10) + "."
                  : "Existing " + h.status + " is unsent.",
              )
              .join(" ")
          : "") +
        detail +
        (op === "sender"
          ? " Use one owner only. Review existing outreach and obtain approval before sending."
          : "")
      );
    })
    .join("\n");
}
