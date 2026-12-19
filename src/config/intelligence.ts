// Demonstration assumptions only. Calibrate with verified outcomes before operational use.
export const thresholds = {
  initialRolloutDays: 14, lowAdoption: 50, highConsumption: 70, lowConsumption: 20,
  success: 90, acceptance: 80, failure: 25, retry: 30, abandonment: 15,
  minAttempts: 10, minOutputs: 5, decline: 30, minRepeatableWorkflows: 2,
};
export const precedence = [
  "restriction", "conflict", "economics", "friction", "cancellation", "decline",
  "insufficient", "onboard", "expand", "replicate", "monitor",
] as const;

// Exploratory Part 5 policy. No changes to the commercial action rules.
export const valueRules = {
  lowAcceptance: 50, repeat: 2, minFinancialSample: 3, minFinancialCoverage: 0.75,
  smallSample: 30, supportShare: 0.3,
};
