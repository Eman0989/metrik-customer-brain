import v3 from "../../mocks/metrik-intelligence-v3.json";
import { Network, type Lead } from "../../types/outbound";
import { snapshot } from "../../config/outbound";

const day = (offset: number) => new Date(Date.parse(snapshot) + offset * 86400000).toISOString();
const companies = [
  "River Studio",
  "Juniper Brief",
  "Harbour Advisory",
  "Orchid Agency",
  "Beacon Collective",
  "Arc Consulting",
  "Canvas & Co",
  "Delta Logic",
  "Elm Merchants",
  "Wren Labs",
  "Solace Retail",
  "Vale Partners",
  "Mosaic Digital",
  "Tower Software",
  "Poppy Market",
  "Cloudline Partners",
  "Amber Draft",
  "Rain Software",
  "Slate Goods",
  "Loom Advisors",
  "Field Agency",
  "Aspen Tools",
  "Bay Retail",
  "Ridge Partners",
  "Lark Creative",
  "Lumen Apps",
];
const people = [
  "Sam Lee",
  "Ira Vale",
  "Noa West",
  "Jay Ellison",
  "Em Chen",
  "Zoe Parks",
  "Ari Park",
  "Tao Ford",
  "Gia Finch",
  "Ava Pike",
  "Kai Moss",
  "Ash Grey",
  "Rae Song",
  "Ivy Frost",
  "Alex Pine",
  "Drew March",
  "Kim Dawn",
  "Sky Fox",
  "Jo Storm",
  "Toni Quinn",
  "Wes King",
  "Eva Nash",
  "Vic Reed",
  "Lou Wood",
  "Uma Rain",
  "Nat Stone",
];
const events = [
  ["workflow_problem", "Your team flagged manual reporting as a bottleneck."],
  ["hiring", "Your team is hiring for operations."],
  ["team_expansion", "Your team is adding new colleagues."],
  ["new_leadership", "Your operations team has a new lead."],
  ["new_markets", "Your team is entering a new market."],
  ["technology_adoption", "Your team is adopting new reporting tools."],
  ["complexity", "Your team is coordinating more recurring work."],
];
const profiles = {
  Agency: ["reporting", "Marketing", "Reporting dashboard", "Draft recurring client reports"],
  Consulting: ["meeting", "Client services", "Calendar", "Prepare recurring client meetings"],
  Software: ["alerts", "Operations", "Slack", "Review operational alerts"],
  Retail: ["competitor", "Strategy", "Public sources", "Track competitor changes"],
};
export function buildNetwork(): Network {
  const d: Network = {
    employees: [],
    prospects: [],
    relationships: [],
    buying_signals: [],
    outreach: [],
    evidence: [],
  };
  const names = [
    ...v3.data.employees.map((e) => e.display_name),
    "Lina",
    "Omar",
    "Nora",
    "Ben",
    "Elisa",
    "Theo",
  ];
  names.forEach((name, i) =>
    d.employees.push({
      employee_id: "E" + (i + 1),
      display_name: name,
      department: i % 2 ? "Success" : "Growth",
      role: "Demo specialist",
      network_source: "Synthetic scenario only",
      network_authorised: i !== 7,
      active: true,
      availability: i === 6 ? "unavailable" : i === 5 ? "limited" : "available",
      data_origin: "synthetic",
    }),
  );
  companies.forEach((company_name, index) => {
    const n = index + 1,
      id = "P" + n;
    const industry = (
      n <= 7
        ? n === 3 || n === 6
          ? "Consulting"
          : "Agency"
        : ["Software", "Retail", "Consulting", "Agency"][(n - 8) % 4]
    ) as keyof typeof profiles;
    const [key, team, integration, need] = profiles[industry];
    const item = v3.data.part5.public_reference.use_cases.find((c) => c.use_case_id === key)!;
    const proof = (ref: string, claim: string, days = -12) => {
      d.evidence.push({
        evidence_id: ref,
        prospect_id: id,
        claim,
        source: "Synthetic scenario " + id,
        observed_at: day(days),
        data_origin: "synthetic",
      });
      return ref;
    };
    const past = n === 4 || n >= 18;
    const risks: Lead["risks"] =
      n === 10
        ? ["unsupported", "capability"]
        : n === 11
          ? ["incompatible"]
          : n === 12
            ? ["onboarding"]
            : n === 13
              ? ["inefficiency"]
              : [];
    const restricted = n === 5,
      sparse = n === 14;
    const owner = n === 1 ? "E1" : n === 16 ? "E7" : null;
    const p: Lead = {
      prospect_id: id,
      company_name,
      company_id: "org_" + id,
      display_name: sparse ? null : people[index],
      job_title: sparse ? null : "Operations lead",
      industry: sparse ? null : industry,
      company_size: sparse ? null : n % 2 ? "11–50" : "51–200",
      identity_verified: !sparse,
      permission: restricted ? false : sparse ? null : true,
      owner_id: owner,
      customer_conflict: n === 15,
      professional_profile_url: null,
      relevant_use_cases: sparse ? null : [key],
      workflow: sparse ? null : n === 11 ? "Offline review and sign-off" : item.title,
      team: sparse ? null : n === 12 ? "Finance" : team,
      integrations: sparse
        ? null
        : n === 10
          ? ["Closed document repository"]
          : key === "meeting"
            ? [integration, "Project notes"]
            : [integration],
      need: sparse ? null : n === 11 ? "Approve offline changes" : need,
      potential: sparse ? null : n === 2 ? 100 : n === 7 ? 95 : 70 + (n % 4) * 5,
      risks,
      external_signal_ids: [],
      matched_segment_ids: sparse
        ? []
        : v3.data.part5.segments.filter((s) => s.segment_name === industry).map((s) => s.segment_id),
      contact_status: restricted ? "do_not_contact" : past ? "contacted" : "uncontacted",
      evidence_ids: [],
      data_origin: "synthetic",
    };
    const riskNote = {
      unsupported: "Requires a connector outside the demo support list",
      capability: "Requires unattended sign-off beyond the reviewed draft workflow",
      incompatible: "Requires a closed offline workflow",
      onboarding: "No implementation owner available",
      inefficiency: "Requests repeated full refreshes without incremental filters",
    };
    p.evidence_ids.push(
      proof(
        "profile_" + id,
        [
          company_name,
          p.industry,
          p.company_size,
          p.workflow,
          p.need,
          p.team,
          ...(p.integrations ?? []),
          ...risks.map((r) => riskNote[r]),
          "Potential rubric " + (p.potential ?? "unknown"),
          "Permission " + p.permission,
          "Owner " + (owner ?? "none"),
          "Account conflict " + p.customer_conflict,
        ]
          .filter(Boolean)
          .join(". "),
      ),
    );
    for (let j = 0; j < (n <= 10 ? 2 : 1); j++) {
      const signal_id = "buy_" + id + "_" + j;
      const [kind, summary] = events[(n === 2 || n === 7 ? j : n + j) % events.length];
      const conflict = n === 9 && j === 1;
      const description = conflict ? "The team has paused its automation project." : summary;
      const at = n === 6 ? -80 : -2 - (n % 5) - j;
      const ref = proof("event_" + signal_id, description, at);
      d.buying_signals.push({
        signal_id,
        customer_id: null,
        prospect_id: id,
        signal_type: conflict ? "project_paused" : kind,
        signal_category: "buying_intent",
        description,
        severity: null,
        confidence: null,
        claim_status: "reported",
        detected_at: day(at),
        observed_at: day(at),
        expires_at: day(at + 45),
        source: "Synthetic event register",
        relevance: n === 2 ? 100 : n === 7 ? 95 : 85 - j * 10,
        evidence_quality: n === 17 ? null : n % 4 === 0 && n !== 8 ? "medium" : "high",
        conflicting: conflict,
        evidence_ids: [ref],
        data_origin: "synthetic",
      });
      p.external_signal_ids.push(signal_id);
    }
    const first = n === 1 ? 1 : n === 8 || n === 16 ? 7 : (n % 5) + 1;
    const second = n === 1 ? 2 : n === 8 ? 3 : n === 3 ? 6 : n === 17 ? 8 : ((first + 1) % 5) + 1;
    [first, second].forEach((num, j) => {
      const employee_id = "E" + num,
        relationship_id = n === 1 ? "L" + j : "link_" + id + "_" + j;
      const type =
        n === 1 && j
          ? "shared_education"
          : n === 2 && !j
            ? "mutual_connection"
            : !j || n === 8
              ? "former_colleague"
              : n === 3
                ? "mutual_connection"
                : "existing_connection";
      const collaborated = type === "former_colleague";
      const intro = type === "mutual_connection";
      const relationship_context = collaborated
        ? "Worked together on an operations project."
        : intro
          ? "A mutual contact offered an introduction."
          : type === "shared_education"
            ? "Shared education only."
            : "Professional network connection only.";
      const at = n === 2 ? -3 : !j ? -16 : n === 8 ? -60 : -290;
      d.relationships.push({
        relationship_id,
        employee_id,
        prospect_id: id,
        relationship_type: type,
        relationship_context,
        last_interaction: sparse ? null : day(at),
        relationship_strength: null,
        collaborated,
        relevant: collaborated || intro,
        introduction: intro,
        permitted: !restricted && !sparse,
        evidence_ids: [proof("rel_" + relationship_id, employee_id + " " + relationship_context, at)],
        data_origin: "synthetic",
      });
    });
    if (past || n === 1) {
      const original = v3.data.outreach[0];
      d.outreach.push({
        outreach_id: n === 1 ? original.outreach_id : "past_" + id,
        employee_id: "E" + first,
        prospect_id: id,
        recommendation_id: "prior_" + id,
        channel: "email",
        message: n === 1 ? original.message : "Would a supervised workflow example be useful?",
        personalisation_reason: null,
        evidence_ids: [...p.evidence_ids],
        created_at: day(-10),
        sent_at: past ? day(-9) : null,
        approval_status: past ? "approved" : "pending",
        delivery_status: past ? "sent" : "draft",
        response_status: past ? "no_response" : "unknown",
      });
    }
    d.prospects.push(p);
  });
  return Network.parse(d);
}
