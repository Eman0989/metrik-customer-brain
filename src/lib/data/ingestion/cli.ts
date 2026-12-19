import path from "node:path";
import {generateOutbound} from "../../outbound/generate";
import { generatePart5 } from "../../knowledge/part5/generate";
import { generateMemory } from "../../memory/generate";
import fs from "node:fs";
import { researchPath } from "../adapters/viktor";
import { filesIn } from "../readers";
import { ingest, inspect, prepare, rebuild } from "./index";
import { read, safePath } from "../../knowledge/filesystem";
import { brainRoot, publish, ManifestSchema } from "../../knowledge/manifest";

const root = process.cwd();
const [command, flag, value] = process.argv.slice(2);
const research = path.join(root,researchPath);
const fixtures = path.join(root,"tests/fixtures");
function demo(verify = false) {
  const result = prepare(inspect(fixtures));
  if (result.rejected.length || result.entries.some(e => e.data.data_origin !== "synthetic"))
    throw Error("Unexpected demo input");
  publish(safePath(root,"demo"),result.entries,result.report,verify);
}
if (command === "ingest") {
  if (flag && (flag !== "--input" || !value)) throw Error("Use --input DIRECTORY");
  const raw = path.join(root,"data/raw/viktor");
  const input = value ? path.resolve(value) : fs.existsSync(research) ? research : filesIn(raw).length ? raw : fixtures;
  console.log("Input:", input);
  demo();
  ingest(root,input);
  generateMemory();
} else if (command === "index") {
  demo();
  rebuild(root);
  generateMemory();
} else if (command === "validate") {
  const files = read(root,"data/processed/viktor/input.json") as Parameters<typeof prepare>[0];
  const result = prepare(files);
  publish(root,result.entries,result.report,true);
  demo(true);
  console.log("Validated canonical records, references, hashes, graph, indexes and manifest.");
} else if (command !== "report") throw Error("Unknown command");
if (command !== "report" && ManifestSchema.parse(read(brainRoot(root),"manifest.json")).intelligence_manifest)
  generatePart5(command==="validate");
if(command==="index"||command==="validate")generateOutbound(command==="validate");
console.log(JSON.stringify(read(brainRoot(root),"evaluation/report.json"),null,2));
