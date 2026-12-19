import { expect, test } from "vitest";
import { z } from "zod";
import * as s from "@/types";
import { mockResponses, mockIntelligence, mockSimulate } from "@/mocks";
import productive from "../fixtures/productive.json";
import frustrated from "../fixtures/frustrated.json";
import expansion from "../fixtures/expansion.json";
import cancelled from "../fixtures/cancelled.json";
import champion from "../fixtures/champion.json";
import insufficient from "../fixtures/insufficient.json";
import network from "../fixtures/network.json";
import source from "../fixtures/source.json";

const cases = [productive, frustrated, expansion, cancelled, champion, insufficient];

const records: [string, z.ZodType, unknown[]][] = [
  ["source_id", s.SourceSchema, [source.source]],
  ["company_id", s.CompanySchema, cases.flatMap(c => c.company ? [c.company] : [])],
  ["customer_id", s.CustomerSchema, cases.map(c => c.customer)],
  ["discovery_id", s.DiscoverySchema, cases.flatMap(c => c.discovery)],
  ["snapshot_id", s.UsageSnapshotSchema, cases.flatMap<unknown>(c => c.usage)],
  ["profitability_id", s.ProfitabilitySchema, cases.flatMap(c => c.profitability)],
  ["signal_id", s.SignalSchema, cases.flatMap(c => c.signals)],
  ["event_id", s.MemoryEventSchema, cases.flatMap(c => c.memory)],
  ["evidence_id", s.EvidenceSchema, [...cases.flatMap(c => c.evidence), network.evidence]],
  ["segment_id", s.SegmentSchema, [champion.segment]],
  ["employee_id", s.EmployeeSchema, network.employees],
  ["prospect_id", s.ProspectSchema, [network.prospect]],
  ["relationship_id", s.RelationshipSchema, network.relationships],
  ["recommendation_id", s.RecommendationSchema, [...cases.flatMap(c => c.recommendations), network.recommendation]],
  ["outreach_id", s.OutreachSchema, [network.draft]],
  ["simulation_id", s.SimulationSchema, [mockSimulate.data]],
  ["node_id", s.KnowledgeNodeSchema, mockIntelligence.data?.nodes ?? []],
  ["edge_id", s.KnowledgeEdgeSchema, mockIntelligence.data?.edges ?? []],
];

const aliases: Record<string, string> = {
  source_node_id: "node_id", target_node_id: "node_id", assigned_employee_id: "employee_id",
  supporting_signal_ids: "signal_id", external_signal_ids: "signal_id",
  matched_segment_ids: "segment_id", contradicting_evidence_ids: "evidence_id",
};

function verify(rows: typeof records) {
  const ids = new Map<string, string>();
  const parsed = rows.flatMap(([key, schema, values]) => values.map(value => {
    const row = schema.parse(value) as Record<string, unknown>;
    const id = s.EntityIdSchema.parse(row[key]);
    if (ids.has(id)) throw Error("Duplicate ID " + id);
    ids.set(id, key);
    if ("data_origin" in row && row.data_origin !== "synthetic") throw Error("Unexpected origin");
    return row;
  }));
  for (const row of parsed) {
    for (const [field, value] of Object.entries(row)) {
      if (!/_ids?$/.test(field) || value === null) continue;
      for (const id of Array.isArray(value) ? value : [value]) {
        const target = aliases[field] ?? field.replace(/s$/, "");
        if (!ids.has(id) || (field !== "related_entity_ids" && ids.get(id) !== target)) {
          throw Error("Broken " + field + " reference " + id);
        }
      }
    }
  }
}

test("all fixture entities parse, have unique IDs and resolve references", () => {
  for (const file of [...cases, source, network]) expect(file.data_origin).toBe("synthetic");
  verify(records);
  expect(new Set(network.relationships.map(r => r.employee_id)).size).toBe(2);
});

test.each([{ customer_id: "emp_a" }, { evidence_ids: ["ev_missing"] }])(
  "detects invalid fixture references %j", override => {
    expect(() => verify([...records, ["snapshot_id", s.UsageSnapshotSchema,
      [{ ...expansion.usage[0], snapshot_id: "bad", ...override }]]])).toThrow(/Broken/);
  },
);

const requests: Record<string, unknown> = {
  "GET /api/customers/[id]": { id: "cus_3" },
  "GET /api/customers/[id]/memory": { id: "cus_3" },
  "POST /api/simulate": { customer_id: "cus_3", scenario_name: "Synthetic onboarding",
    assumptions: ["Second department joins"], modified_inputs: { training_sessions: 2 } },
  "POST /api/outreach/generate": { prospect_id: "pros_6", employee_id: "emp_a",
    recommendation_id: "rec_6", channel: "email" },
  "POST /api/outreach/approve": { outreach_id: "draft_6" },
};

for (const route of Object.keys(s.ApiContracts) as (keyof typeof s.ApiContracts)[]) {
  test(route, () => {
    const contract = s.ApiContracts[route];
    contract.request.parse(requests[route] ?? {});
    const response = contract.response.parse(mockResponses[route]);
    expect(response.success).toBe(true);
    expect(response.meta.data_origins).toEqual(["synthetic"]);
    expect(response.meta.source_ids).toEqual([source.source.source_id]);
  });
}
