import {PatternSchema} from "../../types/value";
import {getEvidenceById,getSourceById} from "../knowledge/retrieval";

type Theme=[string,string,string,number[],string,string,string];
const leave:Theme[]=[
  ["credit_spend","Unexpected credit spend","Unwanted suggested tasks and apparent unused automations depleted credits.",[41,42],"Teams experimenting with routines","Useful work may compete with unwanted runs.","Audit run logs with the owner before changing plans."],
  ["pricing","Pricing and model confusion","Initial price shock and uncertainty about model selection coexist with reported benefits.",[39,40],"Reporting and support teams","Customers may struggle to explain their bill.","Compare accepted outputs with credits by workflow."],
  ["onboarding","Activation barriers","Login trouble and requests for beginner tutorials suggest setup obstacles.",[44,45],"New or returning users","Access barriers can delay a first useful result.","Verify permissions and walk through one task."],
  ["integration","Missing connections","A reviewer requested additional connectors. A platform summary also reported gaps.",[43,44],"Teams depending on connected apps","A missing dependency can interrupt work.","Check current connector availability and the actual blocker."],
  ["quality","Unreliable results","Review summaries mention inaccuracies, disconnects and debugging difficulties.",[38,43],"Cross-tool workflows","Manual correction may erode usefulness.","Inspect rejected work and error logs."],
];
const stay:Theme[]=[
  ["time","Time returned to teams","Scheduled work and faster research reportedly reduced manual effort.",[33,34,39],"Operations and support","Less repetitive work may justify spend.","Measure time saved against a baseline."],
  ["automation","Recurring work embedded in processes","Teams describe recurring alerts, reports and meeting preparation.",[32,33,37,40],"Reporting and client operations","Repeatable work may support continued use.","Check run history, reuse and output acceptance."],
  ["cross_team","Use across teams and tools","Cases describe cross-department workflows and multi-tool adoption.",[31,32,34,35],"Multiple departments","Existing workflows could be shared.","Confirm which teams still use the work."],
  ["support","Support resolution and stated intent","A reviewer updated feedback after support intervened and expressed intent to continue.",[42],"Credit support cases","Timely help may restore confidence.","Check subsequent renewal separately."],
  ["trial","Successful trial","A reviewer reported subscribing after a successful trial and still requested integrations.",[44],"Trial users","A useful first result may support conversion.","Ask which trial result mattered and verify the subscription."],
];
export function retentionPatterns() {
  return (["leave","stay"] as const).flatMap(direction=>(direction==="leave"?leave:stay).map(
    ([category,title,description,refs,who,implication,investigation])=>{
      const claims=refs.map(n=>getEvidenceById("VKT-E"+String(n).padStart(3,"0")));
      if(claims.some(e=>e.data_origin!=="public_research")) throw Error("Unexpected research scope");
      const sources=[...new Set(claims.map(e=>e.source_id))].map(getSourceById);
      return PatternSchema.parse({pattern_id:direction+"_"+category,title,category,direction,description,
        supporting_evidence_ids:claims.map(e=>e.evidence_id),
        contradicting_evidence_ids:[...new Set(claims.flatMap(e=>e.contradicting_evidence_ids))],
        unique_source_count:sources.length,evidence_count:claims.length,evidence_origin:"public_research",
        applicable_customer_characteristics:[who],possible_business_implication:implication,
        recommended_investigation:investigation,source_urls:sources.flatMap(s=>s.url?[s.url]:[]),
        limitations:[...new Set(["Reported themes only. No verified renewal, cancellation or population rate.",
          ...sources.flatMap(s=>s.limitations??[])])]});
    }));
}
