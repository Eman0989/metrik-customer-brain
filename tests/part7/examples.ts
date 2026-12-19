import fs from "node:fs";
import path from "node:path";
import { tmpdir } from "node:os";
import { strict as assert } from "node:assert";
import { outboundStore } from "../../src/lib/outbound/store";
import { handle } from "../../src/lib/outbound/api";
import { write } from "../../src/lib/knowledge/filesystem";
import { generateOutbound } from "../../src/lib/outbound/generate";

async function examples() {
  const store = outboundStore(fs.mkdtempSync(path.join(tmpdir(), "metrik-examples-")));
  const snapshot = generateOutbound();
  const rows = snapshot.data.part7.ranked_opportunities;
  async function save(
    route: Parameters<typeof handle>[0],
    url: string,
    file: string,
    body?: object,
    id?: string,
    status = 200,
  ) {
    const req = new Request(
      "http://localhost/api/" + url,
      body
        ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }
        : {},
    );
    const res = await handle(route, req, id, store);
    assert.equal(res.status, status);
    const result = await res.json();
    write(process.cwd(), "docs/examples/part7/" + file + ".json", result);
    return result.data;
  }
  await save("employees", "employees", "employees");
  await save("prospects", "prospects?page_size=50", "prospects");
  await save("prospects", "prospects?view=ranked&page_size=50", "ranked");
  for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 14])
    await save("detail", "prospects/P" + n, "P" + n, undefined, "P" + n);
  await save("outreach", "outreach", "history");
  const top = rows[0];
  const request = {
    prospect_id: top.prospect_id,
    employee_id: top.recommended_sender!.employee_id,
    recommendation_id: top.recommendation.recommendation_id,
    channel: "email",
  };
  const draft = await save("generate", "outreach/generate", "generate", request);
  await save("generate", "outreach/generate", "duplicate", request, undefined, 409);
  await save("approve", "outreach/approve", "approve", { outreach_id: draft.outreach_id });
  await save("outreach", "outreach?prospect_id=" + top.prospect_id, "after-approval");
}
examples().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
