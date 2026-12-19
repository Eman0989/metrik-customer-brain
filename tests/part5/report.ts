import {evaluate} from "./evaluate";
import {writeText} from "../../src/lib/knowledge/filesystem";
const rows=evaluate(),failed=rows.filter(r=>!r.pass);
writeText(process.cwd(),"docs/part5-benchmark.md",[
  "# Part 5 synthetic behaviour checks","",
  "Total "+rows.length+" · Passed "+(rows.length-failed.length)+" · Failed "+failed.length+" · Agreement "+100*(1-failed.length/rows.length)+"%",
  "","Scripted rule checks only. These scenarios measure neither retention nor real-world predictive accuracy.","",
  "| Case | Expected | Actual | Result | Explanation |","|---|---|---|---|---|",
  ...rows.map(r=>"| "+[r.case,r.expected,r.actual,r.pass?"Pass":"Fail",r.explanation].join(" | ")+" |"),"",
].join("\n"));
console.log(rows.map(r=>[r.case,r.actual,r.pass]));
if(failed.length) process.exitCode=1;
