import { thresholds } from "../../config/intelligence";
import { MatrixSchema,type Facts } from "../../types/value";
import { assessValue } from "./value-realisation";

const advice={
  LOW_USAGE_HIGH_VALUE:"A small workflow may deliver considerable value. Confirm the benefit and review plan suitability without an automatic downgrade.",
  LOW_USAGE_LOW_VALUE:"Review activation barriers and offer guided onboarding.",
  HIGH_USAGE_HIGH_VALUE:"Investigate expansion only after confirming capacity constraints and expected adoption.",
  HIGH_USAGE_LOW_VALUE:"Optimise failing workflows and offer technical assistance before upselling.",
  MODERATE_OR_MIXED:"Review the benefits and remaining friction with the customer.",
  INSUFFICIENT_EVIDENCE:"Request consumption and business outcome evidence before proposing a change.",
};
export function valueMatrix(f:Facts,t=thresholds) {
  const rate=f.consumption_rate,v=assessValue(f).value_classification;
  const key=rate===null || v==="INSUFFICIENT_EVIDENCE"?"INSUFFICIENT_EVIDENCE":
    rate<t.lowConsumption && v==="HIGH_VALUE"?"LOW_USAGE_HIGH_VALUE":
    rate<t.lowConsumption && v==="LOW_VALUE"?"LOW_USAGE_LOW_VALUE":
    rate>=t.highConsumption && v==="HIGH_VALUE"?"HIGH_USAGE_HIGH_VALUE":
    rate>=t.highConsumption && v==="LOW_VALUE"?"HIGH_USAGE_LOW_VALUE":"MODERATE_OR_MIXED";
  return MatrixSchema.parse({classification:key,consumption_rate:rate,interpretation:advice[key]});
}
