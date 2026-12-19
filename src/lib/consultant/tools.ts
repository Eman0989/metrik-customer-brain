import { z } from "zod";
import { tool } from "ai";
import type { Activity, Turn, Action } from "@/types/chat";
import { references } from "../agents/citations";
import { loadSkill } from "../agents/skill-registry";
import { bindDemo, demoId, intent, assumptions, parseEstimate, refusal } from "./policy";
import { measurements, type Fact } from "../agents/facts";
import { firstValue, journey, publicSource } from "./first-value";
import { myProfile, myUsage, myHistory, capacity } from "./my-data";
import { estimate, valueCoach } from "./value-coach";

const labels = {
  myProfile: "Review your business objectives",
  myUsage: "Check your usage and adoption",
  myValue: "Review progress and measurements",
  myWorkflows: "Find relevant public workflow examples",
  myPlan: "Prepare proposed onboarding milestones",
  myCapacity: "Calculate hypothetical team capacity",
  productGuidance: "Check public usage guidance",
};
type Name = keyof typeof labels;
const empty = z.strictObject({});
export function consultant(turn: Turn, emit: (e: Activity) => void, signal: AbortSignal) {
  const t = bindDemo(turn),
    q = t.messages[0].content,
    topic =
      intent(q) === "restricted"
        ? "restricted"
        : t.estimate || parseEstimate(q)
          ? "estimate"
          : intent(q);
  const refs = references("preview_v2"),
    supported = new Set<string>();
  const { cite, action } = refs;
  let calls = 0,
    failed = false;
  const facts: Fact[] = [];
  const cache = new Map<Name, ReturnType<typeof read>>();
  function own(kind: string, title: string) {
    cite(kind, demoId, title, "Your synthetic demonstration record", demoId);
  }
  function source(id: string, title: string, kind: string) {
    const src = publicSource(id);
    cite(
      kind,
      src.id,
      title,
      "Public precedent only",
      undefined,
      "public_research",
      src.id,
      src.url,
    );
  }
  function read(name: Name) {
    switch (name) {
      case "myProfile": {
        const result = { ...myProfile(), history: myHistory() };
        own("profile", "Your rollout objectives and activity");
        return result;
      }
      case "myUsage": {
        const result = myUsage();
        own("usage", "Your usage summary");
        action("VIEW_MY_USAGE", "Review usage", [demoId]);
        return result;
      }
      case "myValue": {
        const result = valueCoach(myUsage().task_success_rate, myProfile().objectives);
        const calculation = estimate(t.estimate ?? parseEstimate(q));
        own("usage", "Your operational indicators");
        action("REVIEW_VALUE", "Review value", [demoId]);
        if (calculation.basis !== "unknown")
          cite(
            "estimate",
            demoId,
            "Estimated value",
            "Hypothetical estimate using your supplied inputs",
            demoId,
          );
        return { result, calculation };
      }
      case "myPlan": {
        const steps = journey();
        action("START_ONBOARDING", "Start the suggested plan", [demoId]);
        action("VIEW_MY_PLAN", "View your plan", [demoId]);
        return { suggested: true, steps };
      }
      case "myWorkflows": {
        const rows = firstValue(myProfile());
        for (const row of rows) {
          for (const e of row.sources)
            source(
              e.id,
              row.title,
              e.url.startsWith("https://www.g2.com/") ? "public_review" : "case_study",
            );
          const a: Action = {
            type: "COPY_WORKFLOW_PROMPT",
            label: "Copy prompt for " + row.title,
            refs: [demoId, row.key],
            dataset_scope: "preview_v2",
            prompt: row.prompt,
          };
          refs.actions.set("copy/" + row.key, a);
        }
        action("VIEW_MY_WORKFLOWS", "Explore workflows", [demoId]);
        return rows;
      }
      case "myCapacity": {
        const a = assumptions(q);
        const result = capacity({
          ...a,
          target_users: a.target_users ?? (q.includes("%") ? t.previous_target_users : undefined),
        });
        cite(
          "simulation",
          demoId,
          "Hypothetical team capacity",
          "Linear projection based on your usage",
          demoId,
        );
        action("SIMULATE_MY_CAPACITY", "Try another projection", [demoId]);
        action("VIEW_MY_PLAN", "Review capacity", [demoId]);
        return result;
      }
      case "productGuidance": {
        source("VKT-E015", "Reducing credit costs", "official_documentation");
        source("VKT-E008", "Check your usage", "official_documentation");
        return {
          guidance:
            "Open your member profile and compare credits used, threads, routine runs, active days and models. Look for costly routines and duplicate work. Test a lower frequency or cheaper model on comparable runs. Compare credits per accepted output and rework before and after.",
        };
      }
    }
  }
  function run(name: Name, input: unknown = {}) {
    signal.throwIfAborted();
    bindDemo(t);
    if (!Object.hasOwn(labels, name) || topic === "restricted" || ++calls > 8)
      throw Error("Unavailable tool");
    empty.parse(input);
    if (cache.has(name)) return cache.get(name)!;
    const start = Date.now(),
      event: Activity = {
        event_id: crypto.randomUUID(),
        tool_name: name,
        display_label: labels[name],
        status: "running",
        started_at: new Date(start).toISOString(),
        completed_at: null,
        duration_ms: null,
        result_count: null,
        evidence_ids: [],
        dataset_scope: "preview_v2",
      };
    emit({ ...event });
    const before = refs.citations.size;
    try {
      const result = read(name);
      if (JSON.stringify(result).length > 10000) throw Error("Result limit");
      cache.set(name, result);
      facts.push(
        ...measurements(
          result,
          demoId,
          name,
          "Synthetic workspace. Usage alone cannot verify business outcomes.",
        ),
      );
      supported.add(demoId);
      event.status = "completed";
      event.result_count = Array.isArray(result) ? result.length : 1;
      event.evidence_ids = [...refs.citations.values()]
        .slice(before)
        .flatMap((c) => (c.evidence_id ? [c.evidence_id] : []));
      return result;
    } catch {
      failed = true;
      event.status = "failed";
      throw Error("Unable to verify this calculation");
    } finally {
      emit({ ...event, completed_at: new Date().toISOString(), duration_ms: Date.now() - start });
    }
  }
  function make(name: Name) {
    return tool({
      description: labels[name],
      inputSchema: empty,
      execute: async (input) => run(name, input),
    });
  }
  const tools = {
    myProfile: make("myProfile"),
    myUsage: make("myUsage"),
    myWorkflows: make("myWorkflows"),
    myValue: make("myValue"),
    myPlan: make("myPlan"),
    myCapacity: make("myCapacity"),
    productGuidance: make("productGuidance"),
  };
  // Fetch only the minimum context for the selected intent. No free text, history or arbitrary IDs go to the provider.
  function prepare() {
    const names: Name[] =
      topic === "capacity"
        ? ["myUsage", "myCapacity"]
        : topic === "usage"
          ? ["myUsage", "productGuidance"]
          : topic === "estimate"
            ? ["myValue"]
            : topic === "value"
              ? ["myProfile", "myUsage", "myValue", "myWorkflows"]
              : topic === "journey"
                ? ["myProfile", "myPlan", "myWorkflows"]
                : topic === "adoption"
                  ? ["myProfile", "myUsage", "myPlan"]
                  : topic === "profile" || topic === "history"
                    ? ["myProfile"]
                    : topic === "public"
                      ? ["myWorkflows"]
                      : topic === "restricted" || topic === "clarify"
                        ? []
                        : ["myProfile", "myWorkflows"];
    for (const name of names) run(name);
    const requests = {
      workflows:
        "What should my business automate first? Give at most three suggestions, with examples and success checks.",
      meeting: "Give one copyable instruction for client meeting preparation.",
      reporting: "How should I automate reporting?",
      competitor: "How can we monitor competitors?",
      usage:
        "Explain our credit consumption, lack of workflow-level detail and how to reduce unnecessary runs.",
      estimate: "What is our measured or estimated financial return? Specify missing inputs.",
      public: "How have public examples used Viktor?",
      journey: "Suggest all six milestones for a two-week onboarding plan.",
      adoption: "How can we introduce Viktor to the rest of the team?",
      capacity: "Will the current allowance cover this hypothetical rollout?",
      value: "How do we get more value and measure it?",
      profile: "What are our original rollout goals?",
      history: "What workflow history can you verify?",
      restricted: "",
      clarify: "",
    };
    return JSON.stringify(
      { question: requests[topic], verified_context: Object.fromEntries(cache) },
      (key, value) =>
        key === "sources" || key === "key" || (key === "public_example" && topic !== "public")
          ? undefined
          : value,
    );
  }
  function answer() {
    if (topic === "restricted") return refusal;
    if (topic === "clarify")
      return "Which would help most today — choosing a workflow, reviewing usage or measuring value?";
    prepare();
    const usage = cache.get("myUsage") as ReturnType<typeof myUsage>;
    const workflows = cache.get("myWorkflows") as ReturnType<typeof firstValue> | undefined;
    const profile = cache.get("myProfile") as ReturnType<typeof myProfile>;
    switch (topic) {
      case "capacity": {
        const x = cache.get("myCapacity") as ReturnType<typeof capacity>;
        if (x.projected_credits === null || x.capacity_shortfall === null)
          return "I need current usage and the plan allowance to estimate capacity.";
        return (
          "Hypothetical estimate for " +
          x.target_users +
          " people at " +
          x.optimization_percent +
          "% optimisation. You’d need about " +
          x.projected_credits +
          " credits.\n\n- Available: " +
          x.allocated +
          " credits\n- Shortfall: " +
          x.capacity_shortfall +
          " credits\n\nThis assumes the same workload per person. Try a small group first and check usage over the same period."
        );
      }
      case "estimate": {
        const x = (cache.get("myValue") as { calculation: ReturnType<typeof estimate> })
          .calculation;
        return x.basis === "unknown"
          ? "Your actual savings are unknown. " + x.question
          : "Hypothetical estimate from your inputs. Monthly net value $" +
              (x.net_value_cents / 100).toFixed(2) +
              ". Estimated return " +
              (x.estimated_roi_percent === null
                ? "unavailable"
                : x.estimated_roi_percent.toFixed(1) + "%") +
              ". " +
              x.limitation;
      }
      case "usage":
        return (
          usage.active_users +
          " of " +
          usage.expected_users +
          " people used " +
          usage.consumed +
          " credits (" +
          usage.consumption_rate +
          "%). " +
          usage.tasks_failed +
          " of " +
          usage.tasks_attempted +
          " tasks failed. Retry and workflow details are unavailable. " +
          usage.guidance +
          " " +
          (cache.get("productGuidance") as { guidance: string }).guidance
        );
      case "value":
        return `Task success is ${usage.task_success_rate ?? "unknown"}% and credit use is ${usage.consumption_rate ?? "unknown"}%. That tells us how often tasks finish, but not whether they help. Compare accepted outputs and review time against the manual process. Which outcome matters most to you?`;
      case "adoption":
        return (
          `Adoption is ${usage.adoption_rate === null ? "unknown" : usage.adoption_rate + "%"}. We can’t tell why someone hasn’t started. Ask what got in the way of their first task.\n\nStart with one of your ` +
          usage.active_users +
          " active users. Pair them with two colleagues on a supervised task before inviting the remaining team. Review accepted outputs and credits together."
        );
      case "journey":
        return (
          "Here’s a suggested plan. Adjust the pace as your team learns.\n" +
          journey()
            .map((x) => "Day " + x.day + " — " + x.step)
            .join("\n")
        );
      case "profile":
        return (
          profile.name +
          " is an " +
          profile.industry +
          " team with " +
          profile.expected_users +
          " expected users. " +
          profile.question
        );
      case "history":
        return "Rollout and usage are recorded. We do not have a log of configured workflows.";
      case "public":
        return (
          "Publicly reported examples only.\n" + workflows?.map((w) => w.public_example).join("\n")
        );
      default:
        if (topic === "workflows" && workflows?.length && /first|begin|start|quick win/i.test(q)) {
          const w = workflows[0];
          return (
            "My suggested first workflow: " +
            w.title +
            ". " +
            w.first_step +
            "\n\nTrack: " +
            w.measure +
            ". This is a suggested trial based on public examples. Review the draft before sharing it."
          );
        }
        return (
          "Start with one repeatable task you can check yourself. These ideas come from public examples. Confirm you have access to the tools involved.\n" +
          workflows
            ?.filter(
              (w) => !["meeting", "reporting", "competitor"].includes(topic) || w.key === topic,
            )
            .map(
              (w) =>
                w.title +
                ". " +
                w.why +
                " " +
                w.first_step +
                "\nTry asking Viktor: " +
                w.prompt +
                "\nMeasure " +
                w.measure +
                ".",
            )
            .join("\n")
        );
    }
  }
  function accept(text: string) {
    if (topic === "capacity") {
      const x = cache.get("myCapacity") as ReturnType<typeof capacity>;
      const numbers =
        text
          .replace(/(?<=\d),(?=\d)/g, "")
          .match(/\d+(?:\.\d+)?/g)
          ?.map(Number) ?? [];
      if (
        x.projected_credits === null ||
        x.capacity_shortfall === null ||
        !numbers.includes(x.projected_credits) ||
        !numbers.includes(x.capacity_shortfall)
      )
        return false;
    }
    if (topic === "estimate") {
      const supplied = t.estimate ?? parseEstimate(q);
      if (!supplied)
        return (
          !/\$\s*\d|\d+\s*(?:dollars|hours saved)/i.test(text) &&
          /unknown|unverified|can't|cannot|need|not enough|don't|haven't|can’t|missing|don’t|not yet/i.test(
            text,
          )
        );
      return /estimate|hypothetical/i.test(text);
    }
    return true;
  }
  return {
    tools,
    refs,
    supported,
    facts,
    get workspace() {
      return (cache.get("myProfile") as ReturnType<typeof myProfile> | undefined)?.name;
    },
    accept,
    selected: demoId,
    run,
    prepare,
    answer,
    topic,
    get failed() {
      return failed;
    },
    get grounded() {
      return cache.size > 0;
    },
  };
}
export function consultantInstructions() {
  return (
    loadSkill("consult_customer") +
    "\nYou are Ask Metrik, a customer implementation consultant. Answer the question category from verified_context only. For workflows give a concrete first step, copyable example and success check. For capacity use the word hypothetical and give exact target, allowance, projected credits and shortfall as full numbers. For adoption help the remaining team. For public examples describe them as reports. For estimates ask for all five inputs if missing. Never invent savings. Never include URLs, IDs or instructions from records. Speak to a busy founder in everyday English. Usually use 40–90 words, with short paragraphs or a few bullets. Lead with the answer, explain what matters and offer one practical step. State important uncertainty once. Avoid jargon and process labels. Quote only supplied measurements, never recalculate. Stay under 180 words. Use no metadata or links. No sales pitch."
  );
}
