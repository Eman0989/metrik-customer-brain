import {expect,test} from "vitest";
import {GET as value} from "@/app/api/customers/[id]/value/route";
import {GET as workflows} from "@/app/api/customers/[id]/workflows/route";
import {GET as detail} from "@/app/api/customers/[id]/route";
import {GET as retention} from "@/app/api/intelligence/retention/route";
import {GET as success} from "@/app/api/intelligence/success-patterns/route";
import {GET as cases} from "@/app/api/use-cases/route";
import {GET as segments} from "@/app/api/segments/route";
import {GET as recommendations} from "@/app/api/recommendations/route";
import {GET as intelligence} from "@/app/api/intelligence/route";
import {GET as evidence} from "@/app/api/evidence/route";
import {FocusedResponses} from "@/lib/intelligence/part5-api";
import {KnowledgeNodeSchema,KnowledgeEdgeSchema} from "@/types";
import {read,safePath} from "@/lib/knowledge/filesystem";
import {brainRoot} from "@/lib/knowledge/manifest";
import {existsSync} from "node:fs";
import v2 from "@/mocks/metrik-demo-v2.json";
import v3 from "@/mocks/metrik-intelligence-v3.json";

const req=(q="dataset_scope=preview_v2")=>new Request("http://localhost/api/test?"+q);
const context={params:Promise.resolve({id:"C1"})};
const routes={"customers/[id]/value":value,"customers/[id]/workflows":workflows,
  "segments":segments,"use-cases":cases,"intelligence/retention":retention,"intelligence/success-patterns":success};
for (const key of Object.keys(routes) as (keyof typeof routes)[]) {
  test("scoped response "+key,async()=>{
    const publicRoute=key==="use-cases"||key==="intelligence/retention";
    const scope=publicRoute?"public_research":"preview_v2";
    const response=await routes[key](req("dataset_scope="+scope),context);
    expect(response.status).toBe(200);
    const body=FocusedResponses[key].parse(await response.json());
    expect(body.meta.dataset_scope).toBe(scope);
    expect(body.success).toBe(true);
    if(Array.isArray(body.data)) expect(body.data.length).toBeGreaterThan(0);
  });
}
test("preview joins and original fields survive",async()=>{
  expect(v3).toMatchObject(v2);
  expect(v3.data.part5.accounts.map(a=>a.customer_id)).toEqual(v2.data.customers.map(c=>c.customer_id));
  expect((await (await detail(req(),context)).json()).data.customer).toEqual(v2.data.customers[0]);
  const result=await (await recommendations(req("dataset_scope=preview_v2&customer_id=C1"))).json();
  expect(result.data[0]).toMatchObject(v2.data.recommendations[0]);
  expect((await evidence(req()).json()).meta.pagination.total).toBe(24);
  expect((await (await intelligence(req("dataset_scope=public_research"))).json()).data.part5.candidate_companies).toHaveLength(7);
  expect((await value(req("dataset_scope=synthetic"),context)).status).toBe(404);
  expect((await segments(req("data_origin=synthetic&dataset_scope=preview_v2"))).status).toBe(400);
  expect((await cases(req("limit=101"))).status).toBe(400);
});
test("graph documents exist and all associations are bidirectionally indexed",()=>{
  const root=brainRoot(process.cwd());
  const nodes=KnowledgeNodeSchema.array().parse(read(root,"relationships/part5_nodes.json"));
  const edges=KnowledgeEdgeSchema.array().parse(read(root,"relationships/part5_edges.json"));
  const adj=read(root,"indexes/part5_adjacency.json") as Record<string,string[]>;
  const ids=new Set(nodes.map(n=>n.node_id));
  expect(ids.size).toBe(nodes.length);
  for(const n of nodes) expect(existsSync(safePath(root,n.relative_file_path))).toBe(true);
  for(const e of edges) {
    expect(ids.has(e.source_node_id)&&ids.has(e.target_node_id)).toBe(true);
    expect(adj[e.source_node_id]).toContain(e.target_node_id);
    expect(adj[e.target_node_id]).toContain(e.source_node_id);
    if(e.target_node_id.startsWith("public_")&&!e.source_node_id.startsWith("public_"))
      expect(e.claim_status).toBe("hypothetical");
  }
});
