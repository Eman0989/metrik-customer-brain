type OpenEnum<T extends string> = T | (string & {});
export interface Customer {
  customer_id: string;
  display_name: string | null;
  industry: string | null;
  customer_status: OpenEnum<"active" | "cancelled"> | null;
}
export interface Discovery {
  customer_id: string;
  expected_users: number | null;
}
export interface Usage {
  customer_id: string;
  active_users: number | null;
  total_credits: number | null;
  credits_consumed: number | null;
  tasks_attempted: number | null;
  tasks_successful: number | null;
  tasks_failed: number | null;
}
export interface Profitability {
  customer_id: string;
  currency: string | null;
  subscription_revenue: number | null;
  infrastructure_cost: number | null;
  support_cost: number | null;
  contribution_amount: number | null;
}
export interface Recommendation {
  customer_id: string;
  recommendation_id: string;
  action: OpenEnum<"EXPAND" | "OPTIMISE" | "INVESTIGATE" | "RECOVER"> | null;
  evidence_ids: string[];
  reasoning: string | null;
  pillar: OpenEnum<"Grow" | "Protect" | "Recover" | "Data check"> | null;
  estimated_impact: number | null;
  priority: OpenEnum<"high" | "medium" | "low"> | null;
  impact_type: OpenEnum<"risk" | "opportunity" | "unknown"> | null;
}
export interface Evidence {
  customer_id: string;
  evidence_id: string;
  claim: string | null;
  data_origin: string | null;
}
export interface Employee {
  employee_id: string;
  display_name: string | null;
  network_authorised: boolean | null;
}
export interface Prospect {
  prospect_id: string;
  display_name: string | null;
  company_name: string | null;
  industry: string | null;
  contact_status: string | null;
}
export interface Relationship {
  relationship_id: string;
  employee_id: string;
  prospect_id: string;
  relationship_type: string | null;
}
export interface Outreach {
  outreach_id: string;
  employee_id: string;
  prospect_id: string;
  approval_status: OpenEnum<"pending" | "approved" | "rejected"> | null;
  delivery_status: OpenEnum<"draft" | "sent"> | null;
  message: string | null;
}
export interface MetrikEvent {
  customer_id: string;
  date: string | null;
  type: OpenEnum<"discovery" | "usage" | "evidence" | "recommendation"> | null;
  description: string | null;
}
export interface Segment {
  segment_id: string;
  segment_name: string | null;
  segment_type: OpenEnum<"reverse_icp" | "negative_icp" | "recovery_candidate"> | null;
  customer_ids: string[];
  sample_size: number | null;
  margin_sample_size: number | null;
  average_revenue: number | null;
  average_contribution_margin: number | null;
  limitations: string | null;
}
export interface Assumptions {
  target_adoption_pct: number | null;
  credit_reduction_pct: number | null;
  plan_capacity_multiplier: number | null;
  period: string | null;
  formula: string | null;
}
export interface ValueItem { text: string; evidence_ids: string[] }
export interface ValueRealisationRecord { customer_id: string; reasons_to_stay: ValueItem[]; reasons_to_leave: ValueItem[]; value_indicators: ValueItem[]; unresolved_friction: ValueItem[]; workflow_suggestions: ValueItem[]; next_actions: ValueItem[] }
export interface MetrikData {
  customers: Customer[];
  discovery: Discovery[];
  usage: Usage[];
  profitability: Profitability[];
  recommendations: Recommendation[];
  evidence: Evidence[];
  employees: Employee[];
  prospects: Prospect[];
  relationships: Relationship[];
  outreach: Outreach[];
  events: MetrikEvent[];
  segments: Segment[];
  assumptions: Assumptions;
  value_realisation?: ValueRealisationRecord[];
  part5?: Part5 | null;
}
export interface Meta { dataset_scope?: string; schema_version?: string; data_origin?: string; period?: string; money_unit?: string; currency?: string; impact_period?: string; impact_basis?: string; priority_order?: string[] }
export interface Envelope { success: boolean; data: MetrikData | null; error: { code: string; message: string } | null; meta: Meta }
type SnapshotPart5 = typeof import("../../../../data/metrik-intelligence-v3.json")["data"]["part5"];
export type ValueClassification = OpenEnum<"HIGH_VALUE" | "MODERATE_VALUE" | "LOW_VALUE" | "MIXED_VALUE" | "INSUFFICIENT_EVIDENCE">;
export type ValueEvidenceType = OpenEnum<"MEASURED_VALUE" | "REPORTED_VALUE" | "INFERRED_VALUE" | "UNKNOWN_VALUE">;
export interface Part5Value {
  customer_id: string; dataset_scope: string;
  value_classification: ValueClassification | null; value_evidence_type: ValueEvidenceType | null;
  positive_indicators: string[]; negative_indicators: string[];
  achieved_objectives: string[]; unmet_objectives: string[]; supporting_evidence_ids: string[];
  supporting_measurements: { task_success_rate: number | null; failure_rate: number | null; acceptance: number | null; recurring_workflows: number | null; retry_rate: number | null; abandonment_rate: number | null };
  measurement_ids: string[]; missing_information: string[]; confidence: string | null; explanation: string | null; limitations: string[];
}
export interface Part5Diagnosis {
  customer_id: string; dataset_scope: string; classification: string | null; findings: string[];
  investigation: string | null; corrective_actions: string[]; evidence_ids: string[]; limitations: string[];
}
export interface Part5Workflow {
  use_case_id: string; recommended_workflow: string | null; why_it_fits: string | null; prerequisites: string[];
  first_practical_step: string | null; success_measurement: string | null; supporting_evidence_ids: string[];
  source_urls: string[]; limitations: string[]; evidence_origin: string; dataset_scope: string; claim_status: string;
}
export interface Part5Account {
  customer_id: string; dataset_scope: string; value: Part5Value | null;
  matrix: { classification: string | null; consumption_rate: number | null; interpretation: string | null } | null;
  time_to_value: { first_successful_task_days: number | null; first_accepted_output_days: number | null; first_recurring_workflow_days: number | null; first_verified_outcome_days: number | null; limitations: string[] } | null;
  diagnosis: Part5Diagnosis | null; contribution: number | null; contribution_basis: string | null;
  currency: string | null; period: string | null; revenue_basis: string | null; workflows: Part5Workflow[];
}
export interface Part5Segment {
  segment_id: string; segment_name: string | null; segment_type: string | null; description: string | null;
  customer_ids: string[]; characteristics: string[]; sample_size: number | null;
  average_revenue: { amount_minor: number; currency: string } | null;
  average_contribution_margin: number | null; retention_rate: number | null;
  common_workflows: string[]; common_integrations: string[]; common_pain_points: string | null;
  evidence_ids: string[]; limitations: string[]; confidence: string | null; dataset_scope: string;
  customer_count: number; active_customer_count: number; cancelled_customer_count: number; financial_sample_size: number;
  total_contribution: number | null; contribution_basis: string | null; contribution_margin: number | null;
  average_adoption: number | null; average_task_success: number | null; active_mrr: number | null;
  currency: string | null; period: string | null; common_use_cases: string[]; observed_characteristics: string[];
  distinguishing_characteristics: string[]; data_coverage: { revenue: number; contribution: number; adoption: number; task_success: number };
  rank: number | null; exploratory: boolean;
}
export interface Part5 {
  dataset_scope: string; accounts: Part5Account[]; segments: Part5Segment[]; negative_icp: Part5Diagnosis[];
  success_patterns: SnapshotPart5["success_patterns"];
  recurring: { currency: string; money_unit: string; active_count: number | null; cancelled_count: number | null; active_mrr: number | null; cancelled_last_paid_revenue: number | null };
  public_reference: SnapshotPart5["public_reference"];
}