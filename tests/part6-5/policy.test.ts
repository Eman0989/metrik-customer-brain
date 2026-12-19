import { it, expect } from "vitest";
import { getCustomerProfile } from "@/lib/memory/customer-memory";
import { detectSignals } from "@/lib/intelligence/signal-engine";
import { decide } from "@/lib/intelligence/decision-engine";
const demo = (letter: string) => getCustomerProfile("demo_" + letter, "synthetic");
it("investigates losses at high and partial adoption without expansion signals", () => {
  for (const active_users of [5, 20]) {
    const p = demo("A");
    p.usage[0].active_users = active_users;
    p.profitability = [{ ...demo("E").profitability[0], customer_id: p.customer.customer_id }];
    expect(decide(p).action).toBe("INVESTIGATE");
    expect(detectSignals(p).signals.some((s) => s.signal_type === "EXPANSION_OPPORTUNITY")).toBe(false);
  }
});
it("prioritises high failure with retries", () => expect(decide(demo("B")).action).toBe("OPTIMISE"));
it("supports a new rollout without inferring churn", () => {
  const p = demo("A");
  p.customer.signup_date = "2026-02-22";
  expect(decide(p).action).toBe("ONBOARD");
  expect(detectSignals(p).signals.some((s) => s.signal_type === "POTENTIAL_CHURN")).toBe(false);
});
it("requires a verified account-specific resolution", () => {
  const p = demo("D");
  expect(decide(p).action).toBe("RECOVER");
  p.resolution!.remaining_blockers = ["unresolved"];
  expect(decide(p).action).toBe("INVESTIGATE");
  p.resolution!.remaining_blockers = [];
  p.resolution!.blocker = "unrelated";
  expect(decide(p).action).toBe("INVESTIGATE");
});
it("investigates missing evidence", () => expect(decide(demo("F")).action).toBe("INVESTIGATE"));
it("avoids upselling healthy accounts within capacity", () => {
  const p = demo("G");
  p.profitability = [
    { ...demo("E").profitability[0], customer_id: p.customer.customer_id, infrastructure_cost: 100 },
  ];
  expect(decide(p).action).toBe("REPLICATE");
});
it("handles active failure conflicts and expired or hypothetical evidence", () => {
  const p = demo("A");
  const old = detectSignals(p).signals[0];
  p.signals = [{ ...old, signal_type: "HIGH_FAILURE_RATE", signal_category: "engagement" }];
  expect(decide(p).action).toBe("INVESTIGATE");
  p.signals[0].expires_at = "2025-01-01T00:00:00Z";
  expect(decide(p).action).toBe("EXPAND");
  p.signals[0].expires_at = null;
  p.signals[0].claim_status = "hypothetical";
  expect(decide(p).action).toBe("EXPAND");
  p.signals[0].claim_status = "reported";
  p.signals[0].signal_type = "POTENTIAL_CHURN";
  expect(decide(p).action).toBe("INVESTIGATE");
  p.do_not_contact = true;
  expect(decide(p).action).toBe("DO_NOT_CONTACT");
});
it("preserves stable recommendations on identical inputs", () =>
  expect(decide(demo("A"))).toEqual(decide(demo("A"))));
