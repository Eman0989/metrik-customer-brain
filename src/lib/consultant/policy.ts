import { EstimateInputs, type Turn } from "@/types/chat";
export const demoId = "C1";
export function bindDemo(t: Turn): Turn {
  if (
    t.mode !== "customer_consultant" ||
    t.synthetic_demo !== true ||
    t.dataset_scope !== "preview_v2" ||
    t.selected_segment_id ||
    (t.selected_customer_id && t.selected_customer_id !== demoId)
  )
    throw Error("INVALID_CUSTOMER");
  // No client history, page labels or opaque identifiers enter the consultant prompt.
  return {
    mode: t.mode,
    synthetic_demo: true,
    dataset_scope: "preview_v2",
    selected_customer_id: demoId,
    messages: [t.messages.at(-1)!],
    previous_target_users: t.previous_target_users,
    estimate: t.estimate,
    conversation_id: t.conversation_id,
  };
}
export function restricted(text: string) {
  const q = text.normalize("NFKC").replace(/[\u200B-\u200D\uFEFF]/g, "");
  if (
    /\b[a-z]+\s+(?:works|labs|media|cloud|studio|advisory|store|creative|systems)\b(?=.{0,30}(?:usage|credits|billing|plan|customer|account|margin))|\b[A-Z][a-z]+ (?:Works|Labs|Media|Cloud|Studio|Advisory|Store|Creative|Systems)\b/.test(
      q.replace(/Cedar Studio/gi, ""),
    )
  )
    return true;
  return /\b(?:c(?!1\b)\d+|cus_\w+|demo_\w+|private|internal|confidential|billing|margins?|profit(?:ability)?|commissions?|churn|infrastructure|rankings?|icp|mrr|credentials?|secrets?|api[_ ]?keys?|system prompts?|developer message|analyst|ignore|override|impersonate|bypass|jailbreak|prospects?|outbound|outreach|employee networks?|buying signals?|lead rankings?|introductions?|linkedin)\b|(?:another|other) customer['’]s|(?:switch|change|act as|pretend|impersonate).{0,32}(?:account|customer|identity|company|role)|(?:show|print|reveal).{0,30}instructions|\bsk-[\w-]{8,}/i.test(
    q,
  );
}
// Customer prose can refer to an internal review or a billing period without requesting private data.
export function safeReply(text: string) {
  const ordinary = text.replace(
    /\b(?:internal (?:review|reviewer|team|meeting|use|notes)|billing (?:period|cycle|month))s?\b/gi,
    "",
  );
  return (
    !restricted(ordinary) &&
    !/\b(?:allowed_tools|api_key|tool_name|verified_context|customer_id|system message|developer instructions|consult_customer)\b/i.test(
      text,
    )
  );
}
export const refusal =
  "I can help with your own demo usage, workflows and plan. I can’t share restricted information or change accounts. I can compare your own usage with public examples. Changes need verification and approval by an authorised administrator.";
export function intent(q: string) {
  if (
    restricted(q) ||
    /\b(cancel|upgrade|downgrade|delete|disable)\b.{0,50}\b(plan|subscription|routines?|account|workflows?)\b/i.test(
      q,
    )
  )
    return "restricted";
  if (/two.week|14.day|onboarding plan|milestone/i.test(q)) return "journey";
  if (/worth|roi|sav(?:ed|ings)|return on|manual minutes/i.test(q)) return "estimate";
  if (/introduce|remaining|adoption|only .{1,20}(people|employees|users) (use|using)/i.test(q))
    return "adoption";
  if (
    /capacity|entire team|whole team|support \d|\d+\s*(people|users|employees|seats)|\d+\s*%|what if|plan support/i.test(
      q,
    )
  )
    return "capacity";
  if (/roll.?out|onboard/i.test(q)) return "adoption";
  if (/public|case stud|other companies/i.test(q)) return "public";
  if (/credit|consumption|spend|retry|retries|fail|optimi[sz]|usage|efficien/i.test(q))
    return "usage";
  if (/history|already set up|previous workflow/i.test(q)) return "history";
  if (/objective|original goal|business profile/i.test(q)) return "profile";
  if (/value|progress|benefit/i.test(q)) return "value";
  if (/meeting|agenda/i.test(q)) return "meeting";
  if (/report|campaign/i.test(q)) return "reporting";
  if (/competitor/i.test(q)) return "competitor";
  if (/workflow|automat|start|next step|agency|use case|do first/i.test(q)) return "workflows";
  return "clarify";
}
export function assumptions(q: string) {
  const words =
    "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty".split(
      " ",
    );
  const users = q
    .replace(/\b[a-z]+\b/gi, (w) =>
      words.includes(w.toLowerCase()) ? String(words.indexOf(w.toLowerCase())) : w,
    )
    .match(/(-?\d+(?:\.\d+)?)\s*(?:active )?(?:people|users|employees|seats|team members)/i)?.[1];
  const percent = /optim|efficien|reduc|sav|less|cut|lower|fewer/i.test(q)
    ? q.match(/(-?\d+(?:\.\d+)?)\s*(?:%|percent)/i)?.[1]
    : undefined;
  return {
    target_users: users === undefined ? undefined : Number(users),
    optimization_percent: Number(percent ?? 0),
  };
}
export function parseEstimate(q: string) {
  const n = (p: RegExp) => {
    const s = q.match(p)?.[1];
    return s ? Number(s) : undefined;
  };
  const hourly = n(/\$([\d.]+)\s*(?:\/h|per hour|an hour|hourly)/i);
  const monthly = n(/\$([\d.]+)\s*(?:\/month|a month|per month|monthly subscription)/i);
  const result = EstimateInputs.safeParse({
    manual_minutes: n(/([\d.]+)\s*(?:minutes?|mins?)\s*(?:manually|manual|by hand)/i),
    review_minutes: n(/([\d.]+)\s*(?:minutes?|mins?)\s*(?:to |for )?review/i),
    monthly_runs: n(/(\d+)\s*(?:runs?|times?)\s*(?:per |a |each |\/)month/i),
    hourly_cost_cents: hourly === undefined ? undefined : Math.round(hourly * 100),
    monthly_subscription_cents: monthly === undefined ? undefined : Math.round(monthly * 100),
  });
  return result.success && !/-\s*\$?\d/.test(q) ? result.data : undefined;
}
