// Synthetic snapshot. These weights describe a review policy, not conversion probabilities.
export const snapshot = "2026-12-19T12:00:00.000Z";
export const outboundPolicy = {
  weights: { fit: 35, relationship: 25, signal: 20, commercial: 10, timing: 10 },
  fit: { industry: 30, size: 10, workflow: 15, need: 15, team: 10, integration: 10, use_case: 10 },
  risks: { capability: 25, unsupported: 25, onboarding: 8, incompatible: 20, inefficiency: 10 },
  type: {
    former_colleague: 25,
    previous_customer: 20,
    mutual_connection: 12,
    shared_employer: 8,
    shared_education: 6,
    existing_connection: 5,
    other: 4,
    unknown: 0,
  },
  minScore: 70,
  minFit: 65,
  minRelationship: 50,
  minCoverage: 0.6,
  minSignal: 50,
  daysRecent: 30,
  daysKnown: 180,
};
export type Policy = typeof outboundPolicy;
