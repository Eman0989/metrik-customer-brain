import { z } from "zod";
import fs from "node:fs";

import {
  EntityIdSchema, SourceSchema, EvidenceSchema, KnowledgeNodeSchema, EvidenceRequestSchema,
  type EvidenceRequest, type Sentiment, type DataOrigin, type NodeType,
} from "../../../types";
import { read, safePath } from "../filesystem";
import { brainRoot, ManifestSchema } from "../manifest";
import { normalize, tokens } from "../../data/normalizers";
import type { Posting } from "../indexing";

export class MissingRecord extends Error {}
export type Filters = NonNullable<EvidenceRequest["filters"]> & {
  page?: number; limit?: number; sort_by?: EvidenceRequest["sort_by"]; sort_order?: EvidenceRequest["sort_order"];
};
type Paging = Pick<Filters,"page" | "limit">;
const pagination = z.object({page:z.int().positive().default(1), limit:z.int().min(1).max(100).default(20)});
function select<T>(ids: string[], options: Paging, load: (id:string) => T) {
  const {page,limit} = pagination.parse(options);
  const start = (page-1)*limit;
  return { items: ids.slice(start,start+limit).map(load), page, limit, total: ids.length };
}
export function createBrain(root: string, useDemo = true) {
  const base = brainRoot(root);
  const getManifest = () => ManifestSchema.parse(read(base,"manifest.json"));
  const index = (name:string) => read(base,"indexes/"+name+".json") as Posting;
  const lookup = (name:string, key:string) => {
    const data = index(name);
    return Object.hasOwn(data,key) ? data[key] : [];
  };
  function document(kind:string, id:string) {
    EntityIdSchema.parse(id);
    const paths = read(base,"indexes/paths.json") as Record<string,string>;
    const file = paths[kind+":"+id];
    if (!file) throw new MissingRecord("Unknown "+kind+" ID: "+id);
    return read(base,file);
  }
  const getSourceById = (id:string) => {
    const source = SourceSchema.parse(document("source",id));
    if (source.source_id !== id) throw Error("Source index mismatch");
    return source;
  };
  const getEvidenceById = (id:string) => {
    const evidence = EvidenceSchema.parse(document("evidence",id));
    if (evidence.evidence_id !== id) throw Error("Evidence index mismatch");
    return evidence;
  };
  const cited = (id:string) => {
    const evidence = getEvidenceById(id);
    const citation = getSourceById(evidence.source_id);
    if ((citation.data_origin === "synthetic") !== (evidence.data_origin === "synthetic"))
      throw Error("Source provenance mismatch");
    return { evidence, citation };
  };
  function searchEvidence(query = "", filters: Filters = {}): {
    items: ReturnType<typeof cited>[]; page:number; limit:number; total:number;
  } {
    if (useDemo && filters.data_origin === "synthetic" && fs.existsSync(safePath(root,"demo/metrik-brain/indexes/by_origin.json")))
      return createBrain(safePath(root,"demo"),false).searchEvidence(query,filters);
    const {page,limit,sort_by,sort_order,...criteria} = filters;
    const validated = EvidenceRequestSchema.parse({ page,page_size:limit,sort_by,sort_order,filters:criteria });
    const f = validated.filters ?? {};
    const groups = [lookup("by_origin",f.data_origin ?? "public_research")];
    if (f.topic) groups.push(lookup("by_topic",normalize(f.topic)));
    if (f.sentiment) groups.push(lookup("by_sentiment",f.sentiment));
    if (f.source_id) groups.push(lookup("by_source",f.source_id));
    if (f.customer_id) groups.push(lookup("by_customer",f.customer_id));
    const q = query || f.q || "";
    if (q) {
      const lex = index("lexical");
      const words = tokens(q);
      if (!words.length) groups.push([]);
      for (const word of words) groups.push(Object.hasOwn(lex,word) ? lex[word] : []);
    }
    const [first,...rest] = groups.sort((a,b) => a.length-b.length);
    const sets = rest.map(group => new Set(group));
    const ids = first.filter(id => sets.every(set => set.has(id)));
    if (sort_by) {
      const dates = read(base,"indexes/dates.json") as Record<string,Record<string,string|null>>;
      const date = (id:string) => dates[id][sort_by] ? Date.parse(dates[id][sort_by]!) : -Infinity;
      ids.sort((a,b) => (date(a)-date(b)) * (sort_order === "desc" ? -1 : 1));
    } else if (sort_order === "desc") ids.reverse();
    return select(ids,filters,id => {
      const item = cited(id);
      if (item.evidence.data_origin !== (f.data_origin ?? "public_research")) throw Error("Origin index mismatch");
      return item;
    });
  }
  const getNodeById = (id:string) => {
    EntityIdSchema.parse(id);
    if (!/^\w+_[a-f0-9]{64}$/.test(id)) throw new MissingRecord("Unknown node ID: "+id);
    return KnowledgeNodeSchema.parse(read(base,"relationships/nodes/"+id+".json"));
  };
  return {
    getManifest, getSourceById, getEvidenceById, searchEvidence, getNodeById,
    getEvidenceByTopic: (topic:string, f:Filters={}) => searchEvidence("",{...f,topic}),
    getEvidenceByCustomer: (customer_id:string,f:Filters={}) => searchEvidence("",{...f,customer_id}),
    getEvidenceBySource: (source_id:string,f:Filters={}) => searchEvidence("",{...f,source_id}),
    getEvidenceBySentiment: (sentiment:Sentiment,f:Filters={}) => searchEvidence("",{...f,sentiment}),
    getEvidenceByOrigin: (data_origin:DataOrigin,f:Filters={}) => searchEvidence("",{...f,data_origin}),
    getRelatedEvidence: (id:string,p:Paging={}) => {
      getEvidenceById(id);
      return select(lookup("related",id),p,cited);
    },
    getNeighbors: (id:string,p:Paging={}) => {
      getNodeById(id);
      return select(lookup("adjacency",id),p,getNodeById);
    },
    getLinkedEvidence: (id:string,p:Paging={}) => select(getNodeById(id).evidence_ids,p,cited),
    getNodesByType: (kind:NodeType,p:Paging={}) => select(lookup("by_type",kind),p,getNodeById),
  };
}

export const {
  getManifest, getSourceById, getEvidenceById, searchEvidence, getEvidenceByTopic,
  getEvidenceByCustomer, getEvidenceBySource, getEvidenceBySentiment, getEvidenceByOrigin,
  getRelatedEvidence, getNodeById, getNeighbors, getLinkedEvidence, getNodesByType,
} = createBrain(process.cwd());
