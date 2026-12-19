import { z } from "zod";
import {
  EntityIdSchema as id,
  IsoDateTimeSchema as iso,
  PercentageSchema as score,
  TextSchema as text,
} from "./common";
import { EmployeeSchema } from "./employee";
import { ProspectSchema } from "./prospect";
import { RelationshipSchema } from "./relationship";
import { SignalSchema } from "./signal";
import { OutreachSchema } from "./outreach";
import { RecommendationSchema } from "./recommendation";
import { ApiResponseSchema } from "./api";

const origin = z.literal("synthetic");
export const Sender = EmployeeSchema.extend({
  availability: z.enum(["available", "limited", "unavailable"]),
  data_origin: origin,
});
export const Risk = z.enum(["capability", "unsupported", "onboarding", "incompatible", "inefficiency"]);
export const Lead = ProspectSchema.extend({
  company_name: text,
  identity_verified: z.boolean().nullable(),
  permission: z.boolean().nullable(),
  owner_id: id.nullable(),
  customer_conflict: z.boolean().nullable(),
  workflow: text.nullable(),
  need: text.nullable(),
  team: text.nullable(),
  integrations: text.array().nullable(),
  potential: score.nullable(),
  risks: Risk.array(),
  data_origin: origin,
});
export const Link = RelationshipSchema.extend({
  collaborated: z.boolean().nullable(),
  relevant: z.boolean().nullable(),
  introduction: z.boolean().nullable(),
  permitted: z.boolean().nullable(),
  data_origin: origin,
});
export const Event = SignalSchema.safeExtend({
  prospect_id: id,
  source: text,
  observed_at: iso,
  relevance: score,
  evidence_quality: z.enum(["high", "medium", "low"]).nullable(),
  conflicting: z.boolean(),
  data_origin: origin,
});
export const Proof = z.strictObject({
  evidence_id: id,
  prospect_id: id,
  source: text,
  claim: text,
  observed_at: iso,
  data_origin: origin,
});
export const Network = z.strictObject({
  employees: Sender.array(),
  prospects: Lead.array(),
  relationships: Link.array(),
  buying_signals: Event.array(),
  evidence: Proof.array(),
  outreach: OutreachSchema.array(),
});
export type Network = z.infer<typeof Network>;
export type Lead = z.infer<typeof Lead>;
export type Link = z.infer<typeof Link>;
export type Sender = z.infer<typeof Sender>;
export type Event = z.infer<typeof Event>;
export const Candidate = z.strictObject({
  employee_id: id,
  name: text.nullable(),
  relationship_id: id,
  relationship_context: text.nullable(),
  score: score.nullable(),
  eligible: z.boolean(),
  explanation: text.array(),
  missing: text.array(),
  blocks: text.array(),
  evidence_ids: id.array(),
});
export const Opportunity = z.strictObject({
  prospect_id: id,
  company_name: text,
  recipient: text.nullable(),
  data_origin: origin,
  score: score.nullable(),
  confidence: z.number().min(0).max(1),
  components: z.strictObject({
    fit: score.nullable(),
    relationship: score.nullable(),
    signal: score.nullable(),
    commercial: score.nullable(),
    timing: score.nullable(),
  }),
  matched: text.array(),
  missing: text.array(),
  contradictions: text.array(),
  segment_id: id.nullable(),
  comparable_customer_ids: id.array(),
  pattern_ids: id.array(),
  use_case_id: id.nullable(),
  use_case_title: text.nullable(),
  precedent_ids: id.array(),
  risk_adjustment: score,
  risks: Risk.array(),
  risk_diagnosis: text,
  ranked_employees: Candidate.array(),
  excluded_employees: Candidate.array(),
  recommended_sender: Candidate.nullable(),
  current_signal_ids: id.array(),
  ignored_signal_ids: id.array(),
  why_now: text.nullable(),
  decision: z.enum(["CONTACT", "MONITOR", "INVESTIGATE", "DO_NOT_CONTACT"]),
  reasons: text.array(),
  evidence_ids: id.array(),
  recommendation: RecommendationSchema,
});
export type Opportunity = z.infer<typeof Opportunity>;
export const Detail = z.strictObject({
  prospect: Lead,
  opportunity: Opportunity,
  relationships: Link.array(),
  buying_signals: Event.array(),
  evidence: Proof.array(),
  outreach: OutreachSchema.array(),
});
export const RankedResponse = ApiResponseSchema(Opportunity.array(), true);
export type RankedResponse = z.infer<typeof RankedResponse>;
export const ProspectDetailResponse = ApiResponseSchema(Detail);
export const OutreachListResponse = ApiResponseSchema(OutreachSchema.array(), true);
export type ProspectDetail = z.infer<typeof Detail>;
export type ProspectDetailResponse = z.infer<typeof ProspectDetailResponse>;
export type OutreachListResponse = z.infer<typeof OutreachListResponse>;
