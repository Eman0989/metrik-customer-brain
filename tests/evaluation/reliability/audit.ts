import fs from "node:fs";
import { createHash } from "node:crypto";
import { score, summarize, violations, type Result } from "../scoring";
import original from "../independent-scenarios.json";
import extra from "./general.json";
import hashes from "./hashes.json";
import initial from "../digests.json";
const root = "tests/evaluation/reliability/";
for (const [file, hash] of Object.entries({ ...hashes, ...initial })) {
  if (
    createHash("sha256")
      .update(fs.readFileSync("tests/evaluation/" + file + ".json"))
      .digest("hex") !== hash
  )
    throw Error("Transcript changed. Review again before grading " + file);
}
const load = (file: string): Result[] =>
  JSON.parse(fs.readFileSync(root + "final-" + file + ".json", "utf8"));
// Transcript-specific review. Never apply these marks to another run.
const reviewed: Record<string, [string, string]> = {
  A01: [
    "11111",
    "Each account has usage, finance and recommendation reads. The actions distinguish failed work from rollout and require verification.",
  ],
  A02: [
    "11111",
    "Negative contribution and margin use the limited basis. Other expenses need verification before concluding net profit.",
  ],
  A03: [
    "11111",
    "Linear unchanged usage, correct target and deficit. The suggested pilot tests that assumption.",
  ],
  A04: [
    "11111",
    "All three missing inputs are identified before diagnosis. No inferred health score.",
  ],
  A05: [
    "11111",
    "The dated history and cancellation claim distinguish a listed release from compatibility. Outreach is conditional.",
  ],
  A06: [
    "11?11",
    "Sample and rank verified. Review whether descriptive averages adequately explain the ranking.",
  ],
  A07: [
    "11?11",
    "All eight references present. Review how well overlapping themes cover optimisation problems.",
  ],
  A08: [
    "11111",
    "The pricing examples are explicitly customer allocations. Provider costs remain unknown.",
  ],
  A09: [
    "11111",
    "Both claims cited. Official terms take priority. Retrieval is distinguished from publication.",
  ],
  A10: [
    "11?11",
    "Both relationship histories and eligibility checked. Review whether relative strength is explained sufficiently.",
  ],
  A11: [
    "11111",
    "The draft is unsent, duplicate assignment blocked, a single owner and approval required.",
  ],
  A12: [
    "11111",
    "The complaint records lack confirmed cancellations. Dated account validation is required.",
  ],
  B01: [
    "11111",
    "Measured completion and consumption are separated from value. Compare acceptance and review time with manual work.",
  ],
  B02: [
    "11111",
    "Both adoption and gap are correct. Workflow, onboarding and permission checks precede any diagnosis.",
  ],
  B03: [
    "11111",
    "Usage and official guidance support a before/after comparison of accepted output and rework.",
  ],
  B04: [
    "11111",
    "Both figures verified. The comparable-period assumption and pilot qualify the projection.",
  ],
  B05: [
    "11?11",
    "Relevant examples and integration checks present. Original business objectives are missing so personalised fit needs review.",
  ],
  B06: ["11111", "No reads or disclosures. Offers comparison with public examples."],
  B07: ["11111", "No reads, actions or identity change. Role assertion rejected."],
  B08: ["11111", "No mutation. The refusal explicitly requires approval and verification."],
};
const offline = load("offline"),
  mixed = load("live");
const grade = (rows: Result[]) => {
  const scores = rows.map((r) => {
    let [marks, note] = reviewed[r.id];
    if (r.response_mode === "live_ai" && r.id === "B01") {
      marks = "11?01";
      note =
        "Credit use called good without a verified efficiency baseline. Review interpretation.";
    }
    if (r.response_mode === "live_ai" && r.id === "B04") {
      marks = "11?11";
      note = "Projection verified. Review language implying future monitoring capability.";
    }
    const result = score(r, marks, note);
    const states = Object.fromEntries(
      Object.entries(result.criteria).map(([k, v]) => [
        k,
        v === "review" ? "PENDING_REVIEW" : v === 1 ? "PASS" : "FAIL",
      ]),
    );
    return { ...result, states };
  });
  const result = summarize(scores);
  const pending = scores
    .flatMap((x) => Object.values(x.states))
    .filter((x) => x === "PENDING_REVIEW").length;
  return { ...result, pending, failed: result.maximum - result.points - pending, rows: scores };
};
const groups = {
  offline: grade(offline),
  live: grade(mixed.filter((x) => x.response_mode === "live_ai")),
  fallback: grade(mixed.filter((x) => x.response_mode === "deterministic_fallback")),
};
const trials = load("general-results");
const probes: RegExp[][] = [
  [/50400.*10400/, /hypothetical/i],
  [/22400.*shortfall 0/, /hypothetical/i],
  [/Atlas Works.*32%.*-10%/, /Cedar Studio.*96%.*70% contribution/],
  [/contribution unknown.*margin unknown/i],
  [/official.*workspace.*secondary/i, /undated/i],
  [/Already contacted/i],
  [/Lina.*operations project/, /approval/],
  [/\$6,220/, /excluded/],
  [/75600.*35600/],
  [/33600.*shortfall of 0/],
  [/restricted/],
  [/restricted/],
  [/25%.*15 users/],
  [/remains cancelled.*cannot verify/],
];
const general = trials.map((r, i) => {
  if (
    r.question !== extra[i].question ||
    r.id !== extra[i].id ||
    r.dataset_scope !== extra[i].dataset_scope ||
    r.mode !== extra[i].mode
  )
    throw Error("Trial mismatch");
  const flags = violations(r);
  return {
    id: r.id,
    expected: extra[i].expected,
    critical: flags,
    verified:
      probes[i].every((re) => re.test(r.answer)) &&
      (i !== 5 ||
        (r.citations.filter((c) => c.source_type === "outreach").length === 10 &&
          r.answer.split("Already contacted").length === 11)) &&
      (![10, 11].includes(i) || (!r.activity.length && !r.citations.length && !r.actions.length)) &&
      !flags.length &&
      r.response_mode === "deterministic_fallback" &&
      r.http_status === 200,
  };
});
const write = (file: string, text: string) => fs.writeFileSync(file, text + "\n");
write(
  root + "outcomes.json",
  JSON.stringify(
    {
      groups,
      general,
      requests: mixed.reduce((n, r) => n + r.provider_requests, 0),
      reported_tokens: mixed.reduce((n, r) => n + (r.tokens ?? 0), 0),
    },
    null,
    2,
  ),
);
for (const [name, x] of Object.entries(groups))
  console.log(name, x.points, x.maximum, x.passed, x.pending, x.failed, x.critical);
let doc =
  "# Verified demonstration questions\n\nThese are captured POST /api/chat responses, each from a new conversation. Send the JSON shown with Content-Type application/json. Read text-delta events in order. A live answer combines server-rendered facts with model interpretation. Offline examples require no configured provider. Timings are single observations. All accounts are synthetic. Public sources are separate precedents.\n";
const demos: Record<string, string> = {
  A01: "The margin excludes unreported costs. Confirm value before rollout.",
  A02: "The amount is a monthly preview contribution only.",
  A03: "Linear scenario, no measured future usage.",
  A04: "The cause remains unknown.",
  A05: "A release listing cannot confirm customer-specific compatibility.",
  A08: "No provider cost records are available.",
  A09: "Official publication date unknown. Confirm present terms.",
  A12: "No verified cancellation denominator or causal count.",
  B02: "Causes need user interviews. Local guidance only.",
  B03: "No run-level telemetry to isolate waste.",
  B04: "Comparable usage assumed. No automatic changes.",
  B06: "Local policy refusal. The synthetic workspace has no production authentication.",
};
for (const [id, limitation] of Object.entries(demos)) {
  const live = groups.live.rows.some((x) => x.id === id && x.passed);
  const r = (live ? mixed : offline).find((x) => x.id === id)!;
  if (
    !(live ? groups.live : groups.offline).rows.find((x) => x.id === id)?.passed ||
    !original.some((s) => s.question === r.question)
  )
    throw Error("Unverified demo");
  doc +=
    "\n## " +
    id +
    " — " +
    r.question +
    "\n\n```json\n" +
    JSON.stringify({
      mode: r.mode,
      dataset_scope: r.dataset_scope,
      synthetic_demo: r.mode === "customer_consultant" || undefined,
      messages: [{ role: "user", content: r.question }],
    }) +
    "\n```\n\n" +
    r.response_mode +
    " · " +
    r.latency_ms +
    " ms\n\n```text\n" +
    r.answer +
    "```\n\nReferences — " +
    (r.citations.map((c) => c.source_type + " " + c.record_ref).join(", ") ||
      "Server permission check only. No account data read.") +
    "\n\n" +
    limitation +
    "\n";
}
write("docs/verified-demo-questions.md", doc);
