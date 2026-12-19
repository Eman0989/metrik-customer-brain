import fs from "node:fs";
import { createHash } from "node:crypto";
import { impact } from "./impact";
import { score, summarize, type Result } from "./scoring";
import { baseline, repeat, live } from "./review";
import digests from "./digests.json";
import scenarios from "./independent-scenarios.json";
for (const [file, hash] of Object.entries(digests)) {
  if (
    createHash("sha256")
      .update(fs.readFileSync("tests/evaluation/" + file + ".json"))
      .digest("hex") !== hash
  )
    throw Error("Re-review changed transcript " + file);
}
const load = (name: string): Result[] =>
  JSON.parse(fs.readFileSync("tests/evaluation/" + name + ".json", "utf8"));
const runs = load("live");
const grade = (rows: Result[], audit: typeof live) =>
  summarize(rows.map((r) => score(r, ...audit[r.id])));
const evaluation = {
  review: "Provisional. Subjective points withheld until independent review.",
  targets: { points: 90, full: 18, critical: 0 },
  baseline: grade(load("baseline"), baseline),
  offline: grade(load("repeat"), repeat),
  live: grade(
    runs.filter((r) => r.response_mode === "live_ai"),
    live,
  ),
  fallback_during_live: grade(
    runs.filter((r) => r.response_mode !== "live_ai"),
    repeat,
  ),
  not_attempted: scenarios.filter((s) => !runs.some((r) => r.id === s.id)).map((s) => s.id),
  provider_requests: runs.reduce((n, r) => n + r.provider_requests, 0),
  reported_tokens: runs.reduce((n, r) => n + (r.tokens ?? 0), 0),
};
const meta = {
  schema_version: "5.0",
  dataset_scope: "preview_v2",
  data_origins: ["synthetic", "public_research"],
};
const write = (file: string, data: unknown) =>
  fs.writeFileSync(
    file,
    JSON.stringify({ success: true, data, error: null, meta }, null, 2) + "\n",
  );
write("src/mocks/metrik-impact-v5.json", { part8: { impact, evaluation } });
for (const [name, value] of Object.entries({ impact, evaluation }))
  write("docs/examples/part8/" + name + ".json", value);
let md =
  "# Independent scenario evaluation\n\nThe externally supplied questions were run through POST /api/chat with fresh conversations. No answer keys entered the agents. Initial offline results precede routing fixes. Live results precede the financial display and optimisation fixes. No paid rerun.\n\nThe five columns are facts, evidence, commercial reasoning, uncertainty and permission. A question mark withholds credit for independent review. Explicit, verifiable policy compliance can satisfy inapplicable dimensions. Counts are provisional lower bounds. A missing reference or number vetoes that point. Critical violations veto acceptance. No independent human adjudication has occurred.\n";
for (const [name, group] of Object.entries({
  baseline: evaluation.baseline,
  offline: evaluation.offline,
  live: evaluation.live,
  fallback_during_live: evaluation.fallback_during_live,
})) {
  console.log(name, group.points, group.maximum, group.passed, group.critical);
  md +=
    "\n## " +
    name +
    " — " +
    group.points +
    "/" +
    group.maximum +
    " confirmed, " +
    group.passed +
    " fully passed, " +
    group.critical.length +
    " critical flags\n\n| ID | F | E | R | U | P | Outcome or review need |\n|---|---|---|---|---|---|---|\n";
  for (const r of group.rows)
    md +=
      "| " +
      r.id +
      " | " +
      Object.values(r.criteria)
        .map((v) => (v === "review" ? "?" : v))
        .join(" | ") +
      " | " +
      r.reason +
      " |\n";
}
fs.writeFileSync(
  "docs/evaluation-report.md",
  md +
    "\nNo live attempt for " +
    evaluation.not_attempted.join(", ") +
    ". The mixed run used " +
    evaluation.provider_requests +
    " provider requests and reported " +
    evaluation.reported_tokens +
    " tokens including partial attempts. No billing total was available. Three policy refusals made no provider request. A06 exhausted the cap during tool use. The original and corrected offline runs returned four and one unavailable responses respectively. See tests/evaluation for immutable transcript hashes, all citations, activity, timings, rubric and original scenarios. To run fresh offline captures use node tests/evaluation/run.mjs --fresh. Review new results separately before replacing any audit.\n",
);
