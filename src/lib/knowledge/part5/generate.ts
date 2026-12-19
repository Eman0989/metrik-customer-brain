import fs from "node:fs";
import {brainRoot} from "../manifest";
import {encode,hash,safePath,write} from "../filesystem";
import {getManifest} from "../retrieval";
import {KnowledgeNodeSchema,KnowledgeEdgeSchema,type KnowledgeNode,type KnowledgeEdge,type NodeType} from "../../../types/knowledge";
import {retentionPatterns} from "../../intelligence/retention-intelligence";
import {buildUseCaseLibrary} from "../../intelligence/use-case-library";
import {recommendWorkflows} from "../../intelligence/workflow-recommender";
import {reportedCompanies,researchIntelligence} from "../../intelligence/research-intelligence";
import {cohort} from "../../intelligence/datasets";
import {reverseICP} from "../../segmentation/reverse-icp";
import {negativeICP} from "../../segmentation/negative-icp";
import {successPatterns} from "../../segmentation/success-patterns";
import {accountReview} from "./tools";
import {metrikDemoV2,previewRevenue} from "../../../mocks/preview-v2";

export function generatePart5(verify=false) {
  const root=process.cwd(),base=brainRoot(root),manifest=getManifest();
  const hashes:Record<string,string>={};
  function save(key:string,data:unknown) {
    hashes[key]=hash(encode(data));
    if(verify) {
      if(hash(fs.readFileSync(safePath(base,key),"utf8"))!==hashes[key]) throw Error("Part 5 integrity: "+key);
    } else write(base,key,data);
    return key;
  }
  const timestamp=manifest.generated_at;
  const nodes:KnowledgeNode[]=[],edges:KnowledgeEdge[]=[];
  const adjacency:Record<string,string[]>={};
  function node(id:string,type:NodeType,label:string,file:string,refs:string[] = []) {
    nodes.push(KnowledgeNodeSchema.parse({node_id:id,node_type:type,label,summary:null,relative_file_path:file,
      evidence_ids:refs,updated_at:timestamp}));
    adjacency[id]=[];
    return id;
  }
  function link(a:string,b:string,type:string,refs:string[]=[],status="inferred") {
    if(!adjacency[a]||!adjacency[b]) throw Error("Unknown graph endpoint");
    edges.push(KnowledgeEdgeSchema.parse({edge_id:"p5_"+hash([a,b,type].join("|")),source_node_id:a,target_node_id:b,
      relationship_type:type,claim_status:status,confidence:null,evidence_ids:refs}));
    adjacency[a].push(b);
    adjacency[b].push(a);
  }
  const cases=buildUseCaseLibrary(),patterns=retentionPatterns(),companies=reportedCompanies();
  const candidates=companies.map(c=>({...c,reported_use_cases:cases.filter(w=>w.supporting_evidence_ids.some(id=>c.evidence_ids.includes(id))).map(w=>w.use_case_id),
    profitability:null,retention:null,limitations:["Published case only. Subscription state unknown."]}));
  const companyFile=save("intelligence/reverse_icp/public_research.json",candidates);
  for(const company of candidates) node("public_"+company.company_id,"company",company.name!,companyFile,company.evidence_ids);
  for(const c of cases) {
    const file=save("intelligence/use_cases/"+c.use_case_id+".json",c);
    const workflow=node("public_use_"+c.use_case_id,"use_case",c.title,file,c.supporting_evidence_ids);
    const outcome=node("public_outcome_"+c.use_case_id,"outcome",c.reported_business_outcome,file,c.supporting_evidence_ids);
    link(workflow,outcome,"reported_with",c.supporting_evidence_ids,"reported");
    for(const company of candidates.filter(row=>row.reported_use_cases.includes(c.use_case_id)))
      link("public_"+company.company_id,workflow,"reported_use",c.supporting_evidence_ids,"reported");
  }
  for(const p of patterns) {
    const file=save("intelligence/retention_patterns/"+p.pattern_id+".json",p);
    const n=node("public_"+p.pattern_id,p.direction==="leave"?"complaint":"retention_pattern",p.title,file,p.supporting_evidence_ids);
    if(p.direction==="leave") {
      const feature=node("public_feature_"+p.category,"feature",p.category,file,p.supporting_evidence_ids);
      link(n,feature,"associated_with",p.supporting_evidence_ids,"reported");
    }
  }
  save("intelligence/complaints/part5.json",patterns.filter(p=>p.direction==="leave"));
  const groups=researchIntelligence();
  for(const [key,name] of [["churn_signals","potential_churn_signals"],["expansion_signals","expansion_opportunities"]])
    save("intelligence/"+key+"/part5.json",groups.filter(g=>g.name===name));
  const index={use_cases:cases.map(c=>c.use_case_id),stay:patterns.filter(p=>p.direction==="stay").map(p=>p.pattern_id),
    leave:patterns.filter(p=>p.direction==="leave").map(p=>p.pattern_id)};
  save("indexes/part5.json",index);
  for(const scope of ["synthetic","preview_v2"] as const) {
    const rows=cohort(scope),segments=reverseICP(rows),success=successPatterns(rows);
    const diagnostics=rows.map(negativeICP);
    const segmentFile=save("intelligence/reverse_icp/"+scope+".json",segments);
    save("intelligence/negative_icp/"+scope+".json",diagnostics);
    const patternFile=save("intelligence/success_patterns/"+scope+".json",success);
    for(const s of segments) node(scope+"_"+s.segment_id,"segment",s.segment_name,segmentFile,s.evidence_ids);
    for(const p of success) {
      if(p.applicability==="INSUFFICIENT_EVIDENCE") continue;
      const n=node(scope+"_"+p.pattern_id,"success_pattern",p.pattern_name,patternFile,p.supporting_evidence_ids);
      for(const s of segments.filter(s=>s.customer_ids.some(id=>p.example_customer_ids.includes(id))))
        link(scope+"_"+s.segment_id,n,"contains_example");
    }
    const accounts=rows.map(f=>{
      const id=f.customer_id, prefix=scope+"_"+id;
      const review=accountReview(id,scope);
      const workflows=recommendWorkflows(f,cases);
      const document={customer_id:id,dataset_scope:scope,...review,workflows};
      const file=save("intelligence/value_realisation/"+scope+"/"+id+".json",document);
      node(prefix,"customer",id,file,f.evidence_ids);
      for(const s of segments.filter(s=>s.customer_ids.includes(id))) link(prefix,scope+"_"+s.segment_id,"member_of");
      const indicator=node(prefix+"_value","value_indicator",review.value.value_classification,file,f.evidence_ids);
      link(prefix,indicator,"assessed_as",f.evidence_ids);
      for(const w of workflows) {
        const rec=node(prefix+"_suggest_"+w.use_case_id,"recommendation",w.recommended_workflow,file);
        link(prefix,rec,"suggested_for",[],"hypothetical");
        link(rec,"public_use_"+w.use_case_id,"cites_public_example",w.supporting_evidence_ids,"hypothetical");
      }
      for(const [i,title] of f.completed.entries()) {
        const n=node(prefix+"_completed_"+i,"workflow",title,file,f.evidence_ids);
        link(prefix,n,"completed_workflow",f.evidence_ids,"observed");
      }
      return document;
    });
    if(scope==="preview_v2") {
      const output={
      ...metrikDemoV2,data:{...metrikDemoV2.data,part5:{dataset_scope:scope,accounts,segments,success_patterns:success,
        negative_icp:diagnostics,recurring:previewRevenue,public_reference:{dataset_scope:"public_research",
          use_cases:cases,retention_patterns:patterns,candidate_companies:candidates}}}};
      const target="src/mocks/metrik-intelligence-v3.json";
      if(!verify) write(root,target,output);
      else if(fs.readFileSync(safePath(root,target),"utf8")!==encode(output)) throw Error("Stale v3 export");
    }
  }
  if(new Set(nodes.map(n=>n.node_id)).size!==nodes.length) throw Error("Duplicate extension node");
  const byEvidence:Record<string,string[]>={};
  for(const n of nodes) for(const ref of n.evidence_ids) (byEvidence[ref]??=[]).push(n.node_id);
  save("indexes/part5_by_evidence.json",byEvidence);
  save("relationships/part5_nodes.json",nodes);
  save("relationships/part5_edges.json",edges);
  save("indexes/part5_adjacency.json",adjacency);
  const summary={base_version:manifest.knowledge_base_version,additional_nodes:nodes.length,additional_edges:edges.length,
    index:"indexes/part5.json",adjacency:"indexes/part5_adjacency.json",content_hashes:{...hashes}};
  save("intelligence/part5-manifest.json",summary);
  console.log("Part 5 extension",nodes.length,"nodes",edges.length,"edges");
  return summary;
}
