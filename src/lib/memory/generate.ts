import fs from "node:fs";
import { read, safePath, write, writeText } from "../knowledge/filesystem";
import { brainRoot } from "../knowledge/manifest";
import { buildCustomerProfile } from "./profile-builder";
import { buildTimeline } from "./timeline";
import { researchIntelligence, reportedCompanies } from "../intelligence/research-intelligence";
import { detectSignals } from "../intelligence/signal-engine";
import { decide } from "../intelligence/decision-engine";

export function generateMemory() {
  const root = process.cwd(), base = brainRoot(root);
  const ids = new Set<string>();
  for (const dir of ["tests/fixtures","tests/scenarios"]) {
    for (const file of fs.readdirSync(safePath(root,dir)).sort().filter(f=>f.endsWith(".json"))) {
      const row = read(root,dir+"/"+file);
      if (!row || typeof row!=="object" || !("customer" in row)) continue;
      const p = buildCustomerProfile(row);
      const id = p.customer.customer_id;
      if (p.data_origin!=="synthetic" || ids.has(id)) throw Error("Invalid demo identity");
      ids.add(id);
      const prefix = "customers/"+id+"/";
      const result = detectSignals(p);
      const recommendation = decide(p,result);
      write(base,prefix+"profile.json",{...p,current_review:{
        signals:result.signals,recommendation,analysis:result.analysis,
      }});
      write(base,prefix+"timeline.json",buildTimeline(p));
      write(base,prefix+"evidence.json",p.evidence);
      writeText(base,prefix+"summary.md",[
        "# "+id+" (synthetic)", "", "Recorded status is "+p.customer.customer_status+".",
        p.usage.length+" usage periods and "+p.evidence.length+" linked claims.",
        "Inferred review action is "+recommendation.action+". "+recommendation.reasoning,
        "No action executed.", "",
      ].join("\n"));
    }
  }
  write(base,"customers/synthetic.json",[...ids].sort());
  write(base,"intelligence/public_research.json",researchIntelligence());
  write(base,"company/reported_cases.json",reportedCompanies());
  console.log("Generated synthetic profiles:",ids.size);
}
