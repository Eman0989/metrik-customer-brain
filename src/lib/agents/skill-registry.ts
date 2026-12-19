import { readFileSync } from "node:fs";
import { safePath } from "../knowledge/filesystem";
export const skills = [
  {
    name: "generate_outbound",
    description: "Review synthetic prospects, buying evidence and permitted introductions",
  },
  {
    name: "investigate_churn",
    description: "Understand complaints and possible reasons to leave",
  },
  {
    name: "investigate_success",
    description: "Explain retention and successful workflows",
  },
  {
    name: "discover_icp",
    description: "Compare industry fit and negative ICP",
  },
  {
    name: "identify_expansion",
    description: "Assess capacity and adoption opportunities",
  },
  {
    name: "recover_customer",
    description: "Investigate recovery after cancellation",
  },
  {
    name: "analyse_profitability",
    description: "Explain revenue and contribution",
  },
  {
    name: "consult_customer",
    description: "Suggest practical workflow experiments",
  },
  {
    name: "verify_evidence",
    description: "Verify product claims and sources",
  },
  {
    name: "simulate_intervention",
    description: "Project hypothetical capacity requirements",
  },
];
export function loadSkill(name: string) {
  const entry = skills.find((s) => s.name === name);
  if (!entry) throw Error("Unknown skill");
  const file = readFileSync(
    safePath(process.cwd(), "metrik-brain/skills/" + entry.name + "/SKILL.md"),
    "utf8",
  );
  if (!file.startsWith("---\nname: " + name + "\n") || file.length > 2500) throw Error("Invalid skill");
  return file;
}
