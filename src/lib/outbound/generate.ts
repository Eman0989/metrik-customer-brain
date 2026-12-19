import v3 from "../../mocks/metrik-intelligence-v3.json";
import { buildNetwork } from "./dataset";
import { rank } from "./engine";
import { draft } from "./draft";
import { graph } from "./knowledge";
import { outboundPolicy, snapshot } from "../../config/outbound";
import { write, read, encode, hash } from "../knowledge/filesystem";
import { brainRoot } from "../knowledge/manifest";

export function generateOutbound(verify = false) {
  const d = buildNetwork(),
    ranked_opportunities = rank(d, Date.parse(snapshot));
  const nodes = graph(d, ranked_opportunities);
  const drafts = ranked_opportunities.filter((o) => o.decision === "CONTACT").map((o) => draft(o));
  const part7 = {
    dataset_scope: "preview_v2",
    data_origin: "synthetic",
    as_of: snapshot,
    policy: outboundPolicy,
    ...d,
    ranked_opportunities,
    drafts,
    limitations: [
      "Simulated professional ties only. No actual network permission or predictive accuracy is implied.",
      "Draft previews are unreserved. Generate before approving.",
    ],
  };
  const output = { ...v3, data: { ...v3.data, part7 } };
  function save(root: string, file: string, value: unknown) {
    if (verify) {
      if (encode(read(root, file)) !== encode(value)) throw Error("Stale outbound file " + file);
    } else write(root, file, value);
  }
  const root = brainRoot(process.cwd());
  save(root, "indexes/outbound.json", nodes);
  save(root, "intelligence/outbound-manifest.json", {
    as_of: snapshot,
    data_origin: "synthetic",
    index: "indexes/outbound.json",
    nodes: Object.keys(nodes).length,
    edges: Object.values(nodes).reduce((s, n) => s + n.links.length, 0) / 2,
    index_hash: hash(encode(nodes)),
    snapshot_hash: hash(encode(part7)),
  });
  save(process.cwd(), "src/mocks/metrik-outbound-v4.json", output);
  console.log(
    "Part 7 synthetic snapshot",
    d.prospects.length,
    "prospects",
    drafts.length,
    "draft previews",
  );
  return output;
}
