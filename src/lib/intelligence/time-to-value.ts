import {FactsSchema,TimeSchema,type Facts} from "../../types/value";

export function timeToValue(input:Facts) {
  const f=FactsSchema.parse(input);
  function elapsed(type:string) {
    if(!f.signup) return null;
    const start=Date.parse(f.signup);
    const times=f.events.filter(e=>e.event_type===type && e.claim_status==="observed")
      .map(e=>Date.parse(e.timestamp)).filter(t=>t>=start && (!f.observation_end || t<=Date.parse(f.observation_end)));
    return times.length?(Math.min(...times)-start)/86400000:null;
  }
  return TimeSchema.parse({first_successful_task_days:elapsed("successful_task"),
    first_accepted_output_days:elapsed("accepted_output"),first_recurring_workflow_days:elapsed("recurring_workflow"),
    first_verified_outcome_days:elapsed("verified_business_outcome"),
    limitations:["Elapsed days from timestamped signup. Missing events do not prove inactivity."]});
}
