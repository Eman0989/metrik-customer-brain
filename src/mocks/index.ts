import * as contracts from "@/types";
import productive from "../../tests/fixtures/productive.json";
import frustrated from "../../tests/fixtures/frustrated.json";
import expansion from "../../tests/fixtures/expansion.json";
import cancelled from "../../tests/fixtures/cancelled.json";
import champion from "../../tests/fixtures/champion.json";
import insufficient from "../../tests/fixtures/insufficient.json";
import network from "../../tests/fixtures/network.json";
import source from "../../tests/fixtures/source.json";

const cases = [productive, frustrated, expansion, cancelled, champion, insufficient];
const time = "2026-03-01T00:00:00Z";

function example(data: unknown, paged = false) {
  return {
    success: true, data, error: null,
    meta: {
      schema_version: "1.0.0", data_origins: ["synthetic"], source_ids: ["src_demo"],
      pagination: paged && Array.isArray(data)
        ? { page: 1, page_size: 20, total: data.length } : null,
    },
  };
}

export const relationshipExamples = contracts.RelationshipSchema.array().parse(network.relationships);

export const mockOverview = contracts.OverviewResponseSchema.parse(example({ customer_count: 6, prospect_count: 1, signal_count: 5 }));

export const mockCustomers = contracts.CustomersResponseSchema.parse(example(cases.map(c => c.customer), true));

export const mockCustomerDetail = contracts.CustomerDetailResponseSchema.parse(example({
  customer: expansion.customer, company: expansion.company, discovery: expansion.discovery,
  usage: expansion.usage, profitability: expansion.profitability,
}));

export const mockCustomerMemory = contracts.CustomerMemoryResponseSchema.parse(example(expansion.memory, true));

export const mockEvidence = contracts.EvidenceResponseSchema.parse(example([...cases.flatMap(c => c.evidence), network.evidence], true));

export const mockSignals = contracts.SignalsResponseSchema.parse(example(cases.flatMap(c => c.signals), true));

export const mockSegments = contracts.SegmentsResponseSchema.parse(example([champion.segment], true));

export const mockIntelligence = contracts.IntelligenceResponseSchema.parse(example({
  nodes: [
    { node_id: "node_3", node_type: "customer", label: "Demo expansion", summary: null,
      relative_file_path: "customers/cus_3.md", evidence_ids: ["ev_3"], updated_at: time },
    { node_id: "node_source", node_type: "source", label: "Demo source", summary: null,
      relative_file_path: "sources/src_demo.md", evidence_ids: ["ev_3"], updated_at: time },
  ],
  edges: [{ edge_id: "edge_3", source_node_id: "node_3", target_node_id: "node_source",
    relationship_type: "associated_with", confidence: null, claim_status: "reported",
    evidence_ids: ["ev_3"] }],
  sources: [source.source],
}));

export const mockEmployees = contracts.EmployeesResponseSchema.parse(example(network.employees, true));

export const mockProspects = contracts.ProspectsResponseSchema.parse(example([network.prospect], true));

export const mockRecommendations = contracts.RecommendationsResponseSchema.parse(example([...cases.flatMap(c => c.recommendations), network.recommendation], true));

export const mockSimulate = contracts.SimulateResponseSchema.parse(example({
  simulation_id: "sim_3", customer_id: "cus_3", scenario_name: "Synthetic onboarding",
  baseline: { active_users: 5 }, assumptions: ["Second department joins"],
  modified_inputs: { training_sessions: 2 }, projected_metrics: { active_users: 9 },
  recommendation: null, limitations: ["Illustrative only"], created_at: time,
  claim_status: "hypothetical",
}));

export const mockGenerateOutreach = contracts.GenerateOutreachResponseSchema.parse(example(network.draft));

export const mockApproveOutreach = contracts.ApproveOutreachResponseSchema.parse(example({ ...network.draft, approval_status: "approved" }));

export const mockResponses = {
  "GET /api/overview": mockOverview,
  "GET /api/customers": mockCustomers,
  "GET /api/customers/[id]": mockCustomerDetail,
  "GET /api/customers/[id]/memory": mockCustomerMemory,
  "GET /api/evidence": mockEvidence,
  "GET /api/signals": mockSignals,
  "GET /api/segments": mockSegments,
  "GET /api/intelligence": mockIntelligence,
  "GET /api/employees": mockEmployees,
  "GET /api/prospects": mockProspects,
  "GET /api/recommendations": mockRecommendations,
  "POST /api/simulate": mockSimulate,
  "POST /api/outreach/generate": mockGenerateOutreach,
  "POST /api/outreach/approve": mockApproveOutreach,
} satisfies Record<keyof typeof contracts.ApiContracts, unknown>;

// Additional detail states for the frontend, including the sparse customer.
export const mockCustomerDetails = cases.map(({ customer, company, discovery, usage, profitability }) =>
  contracts.CustomerDetailResponseSchema.parse(example({ customer, company, discovery, usage, profitability })),
);
