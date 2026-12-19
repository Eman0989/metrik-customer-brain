import { generateMemory } from "./generate";
import { getCustomerProfile } from "./customer-memory";
import { decide } from "../intelligence/decision-engine";
import { customerApi } from "../intelligence/api";
import { write,writeText } from "../knowledge/filesystem";
import type { Action } from "../../types";

const expected:Record<string,Action> = {
  A:"EXPAND", B:"OPTIMISE", C:"ONBOARD", D:"RECOVER", E:"INVESTIGATE",
  F:"INVESTIGATE", G:"REPLICATE", H:"DO_NOT_CONTACT",
};

async function run() {
  generateMemory();
  const root=process.cwd();
  const rows=Object.entries(expected).map(([scenario,target])=>{
    const profile=getCustomerProfile("demo_"+scenario,"synthetic");
    const result=decide(profile);
    return {scenario,target,actual:result.action,pass:result.action===target,reason:result.reasoning};
  });
  const passed=rows.filter(row=>row.pass).length;
  const summary={data_origin:"synthetic",total:rows.length,passed,failed:rows.length-passed,
    decision_agreement:100*passed/rows.length,scenarios:rows};
  write(root,"metrik-brain/evaluation/synthetic-benchmark.json",summary);
  writeText(root,"docs/part4-benchmark.md",[
    "# Synthetic decision benchmark","",
    "These scripted checks measure rule agreement only. They do not measure predictive accuracy on real accounts.","",
    "Total "+rows.length+" · Passed "+passed+" · Failed "+summary.failed+" · Agreement "+summary.decision_agreement+"%","",
    "| Scenario | Expected | Actual | Result | Decision explanation |","|---|---|---|---|---|",
    ...rows.map(r=>[ "",r.scenario,r.target,r.actual,r.pass?"Pass":"Fail",r.reason,""].join(" | ")),
    "",summary.failed ? "See the explanation beside each failed case." : "No failures.","",
  ].join("\n"));
  console.log(summary);
  const routes = ["overview","customers","customers/[id]","customers/[id]/memory","signals","intelligence","recommendations"] as const;
  for (const route of routes) {
    for (const origin of ["synthetic","public_research"]) {
      const id=route.includes("[id]") ? "demo_A":undefined;
      const url="http://localhost/api/"+route.replace("[id]","demo_A")+"?data_origin="+origin;
      const response=customerApi(route,new Request(url),id);
      if (response.status !== (id && origin==="public_research" ? 404 : 200)) throw Error(url);
      const file=route.replace("customers/[id]/memory","memory").replace("customers/[id]","detail");
      write(root,"docs/examples/part4/"+origin+"/"+file+".json",await response.json());
    }
  }
  if (summary.failed) process.exitCode=1;
}
run().catch(error=>{console.error(error);process.exitCode=1;});
