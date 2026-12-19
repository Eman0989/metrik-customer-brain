import { z } from "zod";
import type { UIMessage } from "ai";
export const ChatScope = z.enum(["public_research", "synthetic", "preview_v2"]);
export type ChatScope = z.infer<typeof ChatScope>;
export const Ref = z.string().regex(/^[A-Za-z0-9_-]{1,120}$/);
export const EstimateInputs = z.strictObject({
  manual_minutes: z.number().min(0).max(10080),
  review_minutes: z.number().min(0).max(10080),
  monthly_runs: z.int().min(1).max(100000),
  hourly_cost_cents: z.int().min(0).max(10000000),
  monthly_subscription_cents: z.int().min(0).max(100000000),
});
export type EstimateInputs = z.infer<typeof EstimateInputs>;
export const ChatRequest = z
  .strictObject({
    dataset_scope: ChatScope,
    mode: z.enum(["internal_analyst", "customer_consultant"]).default("internal_analyst"),
    synthetic_demo: z.literal(true).optional(),
    estimate: EstimateInputs.optional(),
    previous_target_users: z.int().min(1).max(100000).optional(),
    conversation_id: Ref.optional(),
    selected_customer_id: Ref.optional(),
    selected_segment_id: Ref.optional(),
    current_page: z
      .string()
      .regex(/^[\w/-]{1,80}$/)
      .optional(),
    messages: z
      .array(
        z.strictObject({
          role: z.enum(["user", "assistant"]),
          content: z.string().trim().min(1).max(2000),
        }),
      )
      .min(1)
      .max(10),
  })
  .refine((r) => r.messages.at(-1)?.role === "user")
  .refine((r) =>
    r.mode === "customer_consultant"
      ? r.synthetic_demo === true && r.dataset_scope === "preview_v2" && !r.selected_segment_id
      : !r.synthetic_demo && !r.estimate && r.previous_target_users === undefined,
  );
export type ChatInput = z.input<typeof ChatRequest>;
export type Turn = z.infer<typeof ChatRequest>;
export type Citation = {
  citation_id: string;
  record_ref: string;
  evidence_id?: string;
  customer_id?: string;
  title: string;
  source_type: string;
  source_url?: string;
  data_origin: "synthetic" | "public_research";
  dataset_scope: ChatScope;
  explanation: string;
};
export type Action = {
  type:
    | "VIEW_CUSTOMER"
    | "VIEW_EVIDENCE"
    | "COMPARE_CUSTOMERS"
    | "OPEN_SIMULATOR"
    | "VIEW_WORKFLOWS"
    | "VIEW_SEGMENT"
    | "REVIEW_RECOMMENDATION"
    | "DRAFT_OUTREACH"
    | "VIEW_MY_USAGE"
    | "VIEW_MY_WORKFLOWS"
    | "START_ONBOARDING"
    | "VIEW_MY_PLAN"
    | "SIMULATE_MY_CAPACITY"
    | "REVIEW_VALUE"
    | "COPY_WORKFLOW_PROMPT";
  prompt?: string;
  label: string;
  refs: string[];
  dataset_scope: ChatScope;
};
export type Activity = {
  event_id: string;
  tool_name: string;
  display_label: string;
  status: "running" | "completed" | "failed";
  started_at: string;
  completed_at: string | null;
  duration_ms: number | null;
  result_count: number | null;
  evidence_ids: string[];
  dataset_scope: ChatScope;
};
export type ChatParts = {
  activity: Activity;
  citation: Citation;
  action: Action;
  trace: { trace_id: string; conversation_id: string; dataset_scope: ChatScope };
  status: {
    mode: "live_ai" | "deterministic_fallback" | "unavailable";
    code?: string;
    capture_kind?: string;
    selected_customer_id?: string;
  };
};
export type MetrikMessage = UIMessage<unknown, ChatParts>;
