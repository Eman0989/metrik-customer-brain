import {UseCaseSchema} from "../../types/value";
import {getEvidenceById,getSourceById} from "../knowledge/retrieval";

type Entry=[string,string,number,string[],string[],string,string,string,string,string[]];
// Applicability and implementation are METRIK proposals. Outcomes are verbatim imported claims.
const library:Entry[]=[
  ["meeting","Client meeting preparation",37,["Agency","Consulting"],["Client services"],
    "Meeting preparation is scattered across tools.","Build an agenda from verified project updates.",
    "Select one recurring client meeting and its approved notes.","Preparation minutes and reviewer corrections",["Project notes","Calendar"]],
  ["reporting","Recurring client reporting",40,["Agency","Consulting"],["Marketing","Client services"],
    "Manual reporting repeats each month.","Draft a monthly report using an approved dashboard.",
    "Choose a client report and agree on three metrics.","Preparation time and accepted reports",["Reporting dashboard"]],
  ["competitor","Competitor research",34,["Retail","Agency","Ecommerce"],["Marketing","Strategy"],
    "Manual competitor checks take time.","Summarise changes across a reviewed competitor list.",
    "Select two competitors and a public information source.","Research turnaround and verified findings",[]],
  ["hr","HR administration",31,[],["HR"],
    "Routine HR instructions are hard to find.","Draft an onboarding checklist from approved procedures.",
    "Choose a non-sensitive procedure with an HR owner.","Checklist completion and corrections",["Procedure library"]],
  ["inbox","Inbox triage",31,[],["Operations","Support"],
    "Incoming mail competes for attention.","Group incoming requests for review.",
    "Define categories on a small redacted sample.","Correct routing and handling time",["Email"]],
  ["prospecting","Prospect research",36,["Media"],["Sales"],
    "Account research requires repeated lookups.","Prepare a brief from approved company sources.",
    "Choose one company and agree on qualifying facts.","Verified facts per brief and time spent",[]],
  ["dashboard","Dashboard generation",39,["Software"],["Support"],
    "Support reporting requires repetitive work.","Draft a support dashboard from approved metrics.",
    "Select one queue and define its status measures.","Accepted dashboards and manual preparation time",["Support data"]],
  ["alerts","Operational alert review",32,["Software"],["Operations"],
    "Teams repeat the same alert checks.","Summarise recurring alerts for operator review.",
    "Choose one low-risk alert stream.","Correctly escalated alerts and review time",["Slack"]],
  ["operations","Scheduled operational checks",33,[],["Operations"],
    "Manual tasks recur on a schedule.","Prepare a recurring operations checklist.",
    "Document one recurring check and its current duration.","Manual minutes per completed check",[]],
];
export function buildUseCaseLibrary() {
  return library.map(([id,title,ref,industries,departments,problem,workflow,first,metric,tools])=>{
    const e=getEvidenceById("VKT-E"+String(ref).padStart(3,"0")),s=getSourceById(e.source_id);
    if(!e.research || !s.url || e.data_origin!=="public_research") throw Error("Missing public citation");
    return UseCaseSchema.parse({use_case_id:id,title,plain_language_description:workflow,
      applicable_industries:industries,applicable_departments:departments,business_problem:problem,
      suggested_workflow:workflow,implementation_steps:[first,"Run one supervised example.","Review the result against the baseline."],
      required_integrations:tools,expected_business_outcome:"Reduce manual effort while maintaining reviewed quality.",
      reported_business_outcome:e.claim,success_measurement:metric,supporting_evidence_ids:[e.evidence_id],
      source_urls:[s.url],evidence_type:e.research.evidence_type,evidence_origin:"public_research",
      limitations:["Steps, prerequisites and applicability are suggested. The source describes its own experience only.",
        ...s.limitations??[]]});
  });
}
