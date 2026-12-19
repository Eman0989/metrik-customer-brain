import {WorkflowSchema,type Facts,type UseCase} from "../../types/value";

type Context=Pick<Facts,"industry"|"dataset_scope"> & Partial<Pick<Facts,
  "company_size"|"objectives"|"use_cases"|"integrations"|"departments"|"completed"|"workflows"|"blockers"|"complaints">>;
const norm=(s:string)=>s.toLowerCase().trim();
export function recommendWorkflows(f:Context,cases:UseCase[]) {
  const implemented=[...f.completed??[],...f.workflows??[]].map(norm);
  const goals=[...f.objectives??[],...f.use_cases??[]].join(" ").toLowerCase();
  const friction=[...f.blockers??[],...f.complaints??[]].join(" ").toLowerCase();
  return cases.flatMap((c,index)=>{
    if(implemented.some(w=>[norm(c.title),c.use_case_id].includes(w))) return [];
    if(c.required_integrations.some(tool=>friction.includes(norm(tool)))) return [];
    const reasons:string[]=[];
    const match=c.applicable_industries.find(i=>f.industry?.toLowerCase().includes(norm(i)));
    const dept=c.applicable_departments.find(d=>f.departments?.map(norm).includes(norm(d)));
    const tool=c.required_integrations.find(t=>f.integrations?.map(norm).includes(norm(t)));
    const goal=norm(c.title).split(" ").find(word=>word.length>=5 && goals.includes(word));
    if(match) reasons.push("Suggested for "+match+" teams");
    if(dept) reasons.push("Relevant to "+dept);
    if(goal) reasons.push("Matches stated focus on "+goal);
    if(!reasons.length) return [];
    if(tool) reasons.push("Uses the existing "+tool+" connection");
    const small=f.company_size==="1-10" && c.use_case_id==="prospecting";
    if(small) reasons.push("Published example began in an eight-person team");
    const row=WorkflowSchema.parse({use_case_id:c.use_case_id,recommended_workflow:c.title,
      why_it_fits:reasons.join(". ")+".",prerequisites:c.required_integrations,
      first_practical_step:c.implementation_steps[0],success_measurement:c.success_measurement,
      supporting_evidence_ids:c.supporting_evidence_ids,source_urls:c.source_urls,
      limitations:[...c.limitations,"Confirm need, access and prior implementation before starting."],
      evidence_origin:"public_research",dataset_scope:f.dataset_scope,claim_status:"hypothetical"});
    return [{row,score:reasons.length+Number(!!goal),index}];
  }).sort((a,b)=>b.score-a.score || a.index-b.index).slice(0,3).map(v=>v.row);
}
