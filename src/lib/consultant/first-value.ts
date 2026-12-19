import { getUseCases, getSupportingEvidence } from "../knowledge/part5/tools";
import { recommendWorkflows } from "../intelligence/workflow-recommender";
import type { Facts } from "@/types/value";

// Only reviewed research precedents can be used in the customer surface.
const approved: Record<string, string> = {
  "VKT-E037": "https://viktor.com/case-study/o8",
  "VKT-E040": "https://www.g2.com/products/viktor-com/reviews",
  "VKT-E034": "https://viktor.com/case-study/true-classic",
  "VKT-E015": "https://viktor.com/blog/how-to-optimize-viktor-credits",
  "VKT-E008": "https://viktor.com/docs/check-usage",
};
export function publicSource(id: string) {
  if (!Object.hasOwn(approved, id)) throw Error("Unapproved source");
  const [record] = getSupportingEvidence([id], "public_research");
  if (record.url !== approved[id]) throw Error("Source changed");
  return { id, url: approved[id] };
}
export function firstValue(profile: Pick<Facts, "industry" | "objectives">) {
  const cases = getUseCases().filter(
    (c) =>
      c.supporting_evidence_ids.length &&
      c.supporting_evidence_ids.every((id) => Object.hasOwn(approved, id)),
  );
  return recommendWorkflows({ ...profile, dataset_scope: "preview_v2" }, cases).map((w) => {
    const c = cases.find((x) => x.use_case_id === w.use_case_id)!;
    return {
      key: c.use_case_id,
      title: c.title,
      objective: c.plain_language_description,
      why: w.why_it_fits,
      prerequisites: w.prerequisites,
      first_step: w.first_practical_step,
      prompt:
        "Using only the approved material I provide, " +
        c.suggested_workflow[0].toLowerCase() +
        c.suggested_workflow.slice(1) +
        " Flag missing facts and cite the source for each update. Leave the draft for my review.",
      measure: w.success_measurement,
      public_example: c.reported_business_outcome,
      sources: c.supporting_evidence_ids.map(publicSource),
      limitations:
        "Proposed experiment. Confirm access and review output before sharing. Public reports are not verified results for your team.",
    };
  });
}
export const milestones = [
  [1, "Pick one business objective and time a manual example."],
  [2, "Choose a starting workflow and confirm access to approved inputs."],
  [3, "Run one example. Ask a reviewer whether the result was useful."],
  [5, "Inspect failed runs, missing inputs and extra revisions."],
  [7, "Compare manual time with review time and check quality."],
  [14, "Review adoption with your team and decide what to improve or repeat."],
] as const;
export function journey(schedule: readonly (readonly [number, string])[] = milestones) {
  return schedule.map(([day, step]) => ({ day, step }));
}
