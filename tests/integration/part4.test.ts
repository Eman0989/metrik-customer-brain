import { expect,test } from "vitest";
import { GET as overview } from "@/app/api/overview/route";
import { GET as customers } from "@/app/api/customers/route";
import { GET as detail } from "@/app/api/customers/[id]/route";
import { GET as memory } from "@/app/api/customers/[id]/memory/route";
import { GET as signals } from "@/app/api/signals/route";
import { GET as intelligence } from "@/app/api/intelligence/route";
import { GET as recommendations } from "@/app/api/recommendations/route";
import { GET as evidence } from "@/app/api/evidence/route";
import { ApiContracts } from "@/types";

const routes = {
  "GET /api/overview":overview,"GET /api/customers":customers,"GET /api/customers/[id]":detail,
  "GET /api/customers/[id]/memory":memory,"GET /api/signals":signals,"GET /api/intelligence":intelligence,
  "GET /api/recommendations":recommendations,"GET /api/evidence":evidence,
};
const request=(query:string)=>new Request("http://localhost/api/test?"+query);
for (const key of Object.keys(routes) as (keyof typeof routes)[]) {
  for(const origin of ["public_research","synthetic"]) test(key+" "+origin, async()=>{
    const response=await routes[key](request("data_origin="+origin),{params:Promise.resolve({id:"demo_A"})});
    const missing=origin==="public_research" && key.includes("[id]");
    expect(response.status).toBe(missing ? 404 : 200);
    const body=ApiContracts[key].response.parse(await response.json());
    expect(body.meta.data_origins).toEqual([origin]);
    if (origin==="public_research") expect(JSON.stringify(body)).not.toContain("src_demo");
    else expect(JSON.stringify(body)).not.toContain("VKT-");
    if (key==="GET /api/overview") expect(body.data).toMatchObject({customer_count:origin==="synthetic"?14:0});
    if (key==="GET /api/evidence") expect(body.meta.pagination?.total).toBe(origin==="synthetic"?6:58);
    if (key==="GET /api/intelligence" && origin==="public_research") expect(body.meta.source_ids).toHaveLength(39);
  });
}

test("filters, sorting, page limits and invalid queries",async()=>{
  const result=await (await recommendations(request("data_origin=synthetic&filters[action]=EXPAND&limit=1"))).json();
  expect(result.data[0].customer_id).toBe("demo_A");
  const list=await (await customers(request("data_origin=synthetic&sort_by=customer_id&sort_order=desc&limit=1"))).json();
  expect(list.data[0].customer_id).toBe("demo_H");
  expect((await signals(request("page=-1"))).status).toBe(400);
  expect((await overview(request("data_origin=synthetic&data_origin=public_research"))).status).toBe(400);
  expect((await detail(request("data_origin=synthetic"),{params:Promise.resolve({id:"../outside"})})).status).toBe(400);
});
