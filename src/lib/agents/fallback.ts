import { portfolioIntent, type shortlist } from "./portfolio-questions";
import { display } from "./facts";
import { assumptions } from "../consultant/policy";
import { outboundAnswer } from "../outbound/analyst";
import type { Registry } from "./tool-registry";
import type { Context } from "./conversation";
import type { account } from "./tools/accounts";
import type * as kb from "../knowledge/part5/tools";
const pct = (v: number | null) => (v == null ? "unknown" : Number(v.toFixed(2)) + "%");
const money = (n: number | null) => (n == null ? "unknown" : display(n, "cents"));
type Metrics = ReturnType<typeof account>["metrics"];
export function fallback(ctx: Context, r: Registry) {
  const { turn, question: q, named } = ctx;
  const id = turn.selected_customer_id,
    scope = turn.dataset_scope;
  const run = (...args: Parameters<Registry["run"]>) => r.run(...args).records;
  const intent =
    scope === "preview_v2" && !named.length && turn.mode === "internal_analyst"
      ? portfolioIntent(q)
      : undefined;
  if (intent) {
    const rows = run("portfolio", { op: intent }) as ReturnType<typeof shortlist>;
    if (!rows.length)
      return "I can’t identify a match from the available active accounts. Which measure should I check?";
    const first = rows[0];
    const coverage =
      " We have costs for " + first.coverage + " of " + first.active + " active customers.";
    if (intent === "leaders")
      return (
        "By monthly contribution, " +
        first.name +
        " leads at " +
        money(first.contribution) +
        ". " +
        rows
          .slice(1)
          .map((x) => x.name + " contributes " + money(x.contribution) + ".")
          .join(" ") +
        coverage +
        " This measures contribution, not net profit or customer satisfaction."
      );
    if (intent === "losses")
      return (
        "Active customers with negative monthly contribution, largest losses first:\n" +
        rows.map((x) => "- " + x.name + ": " + money(x.contribution)).join("\n") +
        "\n" +
        coverage.trim() +
        " Check the cost breakdown before changing plans."
      );
    if (intent === "checkins")
      return (
        "Start with high-priority customers with the lowest recorded contribution. Confirm permission before reaching out.\n" +
        rows.map((x) => "- " + x.name + ": " + x.recommendation.reasoning).join("\n")
      );
    return (
      "Explore wider use with " +
      rows.map((x) => x.name).join(", ") +
      ". These are active accounts with expansion recommendations. Start with " +
      first.name +
      ". " +
      first.recommendation.reasoning +
      " Confirm the team sees value before counting any additional revenue."
    );
  }
  const outbound = outboundAnswer(turn, (input) => run("outbound", input));
  if (outbound) return outbound;
  if (ctx.greeting) return "Hello! What would you like to investigate?";
  if (
    scope === "public_research" &&
    /churn rate|cancell?ed|how many.*(leave|left|churn)/i.test(q)
  ) {
    run("research", { op: "leave" });
    run("library", { op: "manifest" });
    return "There is insufficient evidence for a cancellation count or churn rates. Public complaints about credit spend are reports without verified cancellation outcomes. Check dated account records and reported reasons before attributing churn.";
  }
  if (
    scope === "public_research" &&
    /per[ -](user|seat)|seat.based|shared|conflict|contradict/i.test(q)
  ) {
    const term = /user|seat|pricing|shared|bill/i.test(q)
      ? "seat"
      : q.match(/integration|automation|workflow|credit/i)?.[0];
    if (!term) return "Which product claim should I check?";
    const hits = run("research", { op: "search", query: term }) as {
      evidence_id: string;
      contradictions: string[];
    }[];
    const conflict = hits.find((x) => x.contradictions?.length);
    if (!conflict)
      return "I could not verify a competing claim in the retrieved sources. Please share both references.";
    type Doc = {
      claim: string;
      source: {
        source_type: string;
        title: string;
        publication_date: string | null;
        retrieval_date: string;
      };
    };
    const docs = [conflict.evidence_id, conflict.contradictions[0]]
      .map((id) => run("research", { op: "evidence", id })[0] as Doc)
      .filter(Boolean);
    if (docs.length !== 2)
      return "The conflicting source is unavailable. Confirm both sources first.";
    docs.sort(
      (a, b) =>
        Number(b.source.source_type === "official_documentation") -
        Number(a.source.source_type === "official_documentation"),
    );
    const dates = docs.map((d) => d.source.publication_date);
    return (
      (docs[0].source.source_type === "official_documentation"
        ? "Prefer the official documentation for product terms. "
        : "The sources disagree. ") +
      docs
        .map(
          (d) =>
            d.source.title +
            " (" +
            (d.source.publication_date ?? "undated, retrieved " + d.source.retrieval_date) +
            "). " +
            d.claim,
        )
        .join(" ") +
      (dates.every(Boolean)
        ? " Compare effective dates before relying on either claim."
        : " Publication order is uncertain.") +
      " Confirm the current terms before quoting."
    );
  }
  if (
    /churn rate|actual churn|how many.*cancel|verified (financial )?roi|unsupported|not supported/i.test(
      q,
    )
  ) {
    run("library", { op: "manifest" });
    return "There is insufficient evidence to establish actual churn rates, verified financial ROI or causal effects. We need dated renewals, cancellations and measured business outcomes.";
  }
  if (/low (credit |plan )?(consumption|usage)/i.test(q))
    return "Low consumption alone cannot establish churn risk. A small recurring workflow can still be valuable. Ask what changed for the customer before recommending a downgrade.";
  if (scope === "public_research") {
    if (/complain|leave|stay|retention|friction|churn/i.test(q)) {
      const rows = run("research", {
        op: /stay|retention/i.test(q) ? "stay" : "leave",
      }) as ReturnType<typeof kb.getReasonsToStay>;
      if (rows.length)
        return (
          "Public reports mention " +
          rows.map((x) => x.title.toLowerCase() + " (" + x.evidence_count + ")").join(", ") +
          ". These overlapping counts cannot establish market frequency. " +
          (/stay|retention/i.test(q)
            ? "Confirm the outcome directly."
            : "Check optimisation difficulties, unwanted routine runs and integration access with affected users.")
        );
    }
    if (/processing|provider cost|infrastructure cost/i.test(q)) {
      const pricing = run("research", { op: "search", query: "credits" }) as { claim: string }[];
      if (pricing.length)
        return (
          pricing[0].claim +
          " Advertised allocations describe customer pricing. Actual internal processing costs are unavailable."
        );
    }
    const term = q.match(
      /credits?|pricing|integration|onboarding|automation|workflow|support|slack/i,
    )?.[0];
    if (term) {
      const rows = run("research", { op: "search", query: term }) as { claim: string }[];
      if (rows.length)
        return (
          "Public reports only. " +
          rows
            .slice(0, 2)
            .map((x) => x.claim)
            .join(" ")
        );
    }
    return;
  }
  if (/mrr|recurring revenue/i.test(q)) {
    const row = run("portfolio", { op: "mrr" })[0] as { active_mrr: number | null };
    if (row)
      return (
        "Active monthly recurring revenue is " +
        money(row.active_mrr) +
        ". Historical cancelled payments are excluded."
      );
  }
  if (/industry|segment|reverse icp|unranked/i.test(q)) {
    const rows = run("portfolio", { op: "reverse" }) as ReturnType<typeof kb.getReverseICP>;
    const row =
      rows.find((x) => q.toLowerCase().includes(x.segment_name.toLowerCase())) ??
      rows.find((x) => x.rank === 1);
    if (row)
      return (
        row.segment_name +
        " has " +
        row.financial_sample_size +
        " of " +
        row.active_customer_count +
        " active accounts with comparable financial data. " +
        (row.rank
          ? "Rank " + row.rank + " with " + pct(row.contribution_margin) + " contribution margin."
          : "Unranked. Ranking requires three matched accounts and at least 75% coverage.") +
        " Average task success is " +
        pct(row.average_task_success) +
        " and adoption is " +
        pct(row.average_adoption) +
        ". This is exploratory. Validate workflow fit on a larger sample before targeting."
      );
  }
  if (named.length === 2 || /identical|same credit|different outcomes/i.test(q)) {
    const pair = run(
      "accounts",
      named.length === 2
        ? { op: "compare", id: named[0].customer_id, other_id: named[1].customer_id }
        : { op: "contrast" },
    ) as Metrics[];
    if (pair.length)
      return (
        pair
          .map((a) => {
            const finance = run("accounts", { op: "finance", id: a.customer_id })[0] as
              | {
                  preview?: { contribution_margin: number | null };
                  contribution_margin?: number | null;
                  missing?: string[];
                }
              | undefined;
            const rec = run("accounts", { op: "recommendations", id: a.customer_id })[0] as
              { action: string; reasoning: string } | undefined;
            const margin =
              finance?.preview?.contribution_margin ?? finance?.contribution_margin ?? null;
            return (
              a.name +
              " used " +
              (a.consumed ?? "unknown") +
              " credits (" +
              pct(a.consumption_rate) +
              "), with " +
              pct(a.adoption_rate) +
              " adoption, " +
              pct(a.task_success_rate) +
              " task success and " +
              pct(margin) +
              " contribution margin. " +
              (rec ? rec.action + " — " + rec.reasoning : "Verify the next action.")
            );
          })
          .join("\n") +
        " Credit use alone cannot prove value. Check failed workflows before expansion and confirm missing costs."
      );
  }
  if (/contact first|prioriti[sz]e/i.test(q)) {
    const rows = run("accounts", { op: "priorities" }) as {
      name: string;
      reasoning: string;
      customer_id: string;
    }[];
    if (rows.length) {
      run("accounts", { op: "profile", id: rows[0].customer_id });
      return (
        "One high-priority candidate is " +
        rows[0].name +
        ". " +
        rows[0].reasoning +
        " Confirm permission before contact."
      );
    }
  }
  if (!id) return;
  if (/cancel|recover|win.?back|blocker|reactivat|return|lost|bring back/i.test(q)) {
    const profile = run("accounts", { op: "profile", id })[0] as Metrics;
    if (profile?.status === "cancelled") {
      const claims = run("accounts", { op: "evidence", id }) as { claim: string }[];
      const history = run("accounts", { op: "history", id }) as {
        description?: string;
        summary?: string;
      }[];
      const rec = run("accounts", { op: "recommendations", id })[0] as
        { action: string; reasoning: string } | undefined;
      const trail = [
        ...new Set([
          ...claims.map((c) => c.claim),
          ...history.map((h) => h.description ?? h.summary),
        ]),
      ]
        .filter((t) => t && /cancel|block|release|integrat|resolv|missing|support/i.test(t))
        .slice(0, 3);
      return (
        profile.name +
        " remains cancelled. " +
        (trail.join(" ") || "The original blocker and release history are unknown.") +
        " " +
        (rec?.action === "RECOVER" ? "Review for recovery only. " : "Hold outreach. ") +
        "A release alone cannot verify resolution. Confirm the original requirement, compatibility and remaining blockers with the account owner before outreach."
      );
    }
  }
  if (
    /what if|what happens|optimi[sz]ation|simulate|project|capacity|active users|users become active|full adoption/i.test(
      q,
    ) &&
    /\d|what if|full adoption|simulate/i.test(q)
  ) {
    const users = (text: string) =>
      text.match(/(\d+)\s+(?:active )?(?:users|employees|people|seats)/i)?.[1];
    const target =
      users(q) ??
      (/optimi[sz]ation/i.test(q) && !named.length
        ? turn.messages
            .slice(0, -1)
            .reverse()
            .filter((m) => m.role === "user")
            .map((m) => users(m.content))
            .find(Boolean)
        : undefined);
    const input = assumptions(q);
    run("accounts", { op: "profile", id });
    const x = run("simulate", {
      id,
      target_users: input.target_users ?? (target ? Number(target) : undefined),
      optimization_percent: input.optimization_percent,
    })[0] as ReturnType<ReturnType<typeof account>["project"]>;
    if (x)
      return (
        "Hypothetical estimate for " +
        (x.target_active_users ?? "unknown") +
        " users at " +
        x.optimization_percent +
        "% optimisation.\n\n- Projected credits: " +
        (x.projected_credits ?? "unknown") +
        "\n- Capacity shortfall: " +
        (x.capacity_shortfall ?? "unknown") +
        " credits\n\nThis assumes the same workload per person. Try a smaller group first and check actual usage."
      );
    return;
  }
  if (/automat|workflow/i.test(q)) {
    const rows = run("accounts", { op: "workflows", id }) as ReturnType<
      typeof kb.getRecommendedWorkflows
    >;
    if (rows.length)
      return (
        "These ideas come from public precedents. Check which fit this team before starting.\n" +
        rows.map((w) => "- " + w.recommended_workflow + ". " + w.first_practical_step).join("\n")
      );
    return;
  }
  if (/value|benefit/i.test(q)) {
    const review = run("accounts", { op: "value", id })[0] as ReturnType<typeof kb.accountReview>;
    if (review) return review.value.explanation + " " + review.matrix.interpretation;
  }
  if (/profit|margin|contribution/i.test(q)) {
    const row = run("accounts", { op: "finance", id })[0] as {
      preview?: { contribution: number | null; contribution_margin: number | null };
      contribution: number | null;
      contribution_margin: number | null;
      currency?: string;
    };
    if (row) {
      const f = row.preview ?? row;
      return (
        "Monthly contribution is " +
        (row.currency === "USD"
          ? money(f.contribution)
          : (f.contribution ?? "unknown") + " minor units") +
        ", with a margin of " +
        pct(f.contribution_margin) +
        (f.contribution === null
          ? ". Verify missing revenue and cost inputs before deciding"
          : "") +
        ".\n\nThis is not net profit. Check for other expenses before deciding what to change."
      );
    }
  }
  if (
    !/struggl|fail|flagged|why|adoption|credit|expand|assistance|usage|success|customer|tasks|friction|recommend|risk|value|contact/i.test(
      q,
    )
  )
    return;
  const a = run("accounts", { op: "profile", id })[0] as Metrics;
  const rec = run("accounts", { op: "recommendations", id })[0] as
    { reasoning: string } | undefined;
  if (a && (a.expected_users === null || a.task_success_rate === null)) {
    const f = run("accounts", { op: "finance", id })[0] as { missing?: string[] } | undefined;
    run("accounts", { op: "evidence", id });
    const missing = [
      a.expected_users === null ? "discovery targets" : null,
      a.task_success_rate === null ? "task outcomes" : null,
      f?.missing?.includes("infrastructure_cost") ? "infrastructure costs" : null,
    ].filter(Boolean);
    return (
      a.name +
      " needs a closer look. We’re missing " +
      missing.join(", ") +
      ". Check these first. Low usage alone doesn’t tell us whether the customer is getting value."
    );
  }
  if (
    scope === "preview_v2" &&
    a &&
    /struggl|fail|flagged|friction/i.test(q) &&
    a.failure_rate != null &&
    a.failure_rate > 0
  ) {
    const f = run("accounts", { op: "finance", id })[0] as {
      preview?: { contribution: number | null };
    };
    const amount = f?.preview?.contribution;
    return (
      a.name +
      " has a " +
      pct(a.failure_rate) +
      " task failure rate. " +
      (a.consumption_rate == null
        ? ""
        : "The team used " + pct(a.consumption_rate) + " of its credits. ") +
      (amount == null ? "" : "Monthly contribution is " + money(amount) + ". ") +
      "We can’t see the exact cause. Review a failed run with the team and retest it."
    );
  }
  if (a)
    return (
      a.name +
      " has " +
      (a.active_users ?? "unknown") +
      " active users out of " +
      (a.expected_users ?? "unknown") +
      " expected.\n\nCredit use is " +
      pct(a.consumption_rate) +
      " and task success is " +
      pct(a.task_success_rate) +
      ". " +
      (rec?.reasoning ?? "Check the account history.") +
      " Ask whether those completed tasks are actually useful to the team."
    );
}
