import { generateText, type LanguageModel } from "ai";
import { OutreachSchema, type Outreach } from "../../types/outreach";
import type { Opportunity } from "../../types/outbound";
import { hash } from "../knowledge/filesystem";
import { provider } from "../agents/provider";
import { snapshot } from "../../config/outbound";

export class Conflict extends Error {}
const closings = [
  "Would a short example be useful?",
  "Could I share a sample for your review?",
  "Would you like to try this with one small task?",
];
export function draft(o: Opportunity, channel = "email", choice = 0, now = snapshot): Outreach {
  const sender = o.recommended_sender;
  if (
    o.decision !== "CONTACT" ||
    !sender ||
    !o.why_now ||
    !o.recipient ||
    !o.use_case_title ||
    !sender.relationship_context ||
    !o.evidence_ids.length ||
    !o.precedent_ids.length ||
    !closings[choice]
  )
    throw new Conflict("No eligible draft");
  const intro =
    sender.relationship_context === "A mutual contact offered an introduction."
      ? "A mutual contact offered to introduce us. "
      : sender.relationship_context === "Worked together on an operations project."
        ? "We worked together on an operations project. "
        : "";
  const message =
    "Hi " +
    o.recipient +
    ",\n" +
    intro +
    o.why_now +
    " I thought " +
    o.company_name +
    " might try Viktor for " +
    o.use_case_title.toLowerCase() +
    ". " +
    closings[choice] +
    " — " +
    sender.name;
  return OutreachSchema.parse({
    outreach_id:
      "draft_" +
      hash(JSON.stringify([o.prospect_id, sender.employee_id, message, channel, now])).slice(0, 24),
    employee_id: sender.employee_id,
    prospect_id: o.prospect_id,
    recommendation_id: o.recommendation.recommendation_id,
    channel,
    message,
    personalisation_reason: sender.relationship_context + " " + o.why_now,
    evidence_ids: [...o.evidence_ids, ...o.precedent_ids],
    created_at: now,
    approval_status: "pending",
    delivery_status: "draft",
    sent_at: null,
    response_status: "unknown",
  });
}
// The model can select a reviewed closing. Free-form provider text never becomes a message.
export async function compose(o: Opportunity, channel: string, now: string, model?: LanguageModel) {
  const base = draft(o, channel, 0, now);
  if (!model) return base;
  try {
    const result = await generateText({
      model,
      maxRetries: 0,
      maxOutputTokens: 128,
      abortSignal: AbortSignal.timeout(6000),
      system:
        "Select one closing for a permission-first introduction. Return only the zero-based digit.",
      prompt: JSON.stringify({
        use_case: o.use_case_title,
        context: o.recommended_sender?.relationship_context,
        choices: closings,
      }),
    });
    const choice = result.text.trim();
    if (/^[012]$/.test(choice)) return draft(o, channel, Number(choice), now);
  } catch {
    /* Offline fallback is always a reviewed template. */
  }
  return base;
}
export function configuredModel() {
  return process.env.METRIK_OUTBOUND_AI === "enabled" ? provider().model : undefined;
}
