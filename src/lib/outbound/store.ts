import { readOnly } from "../agents/demo-access";
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { tmpdir } from "node:os";
import { buildNetwork } from "./dataset";
import { compose, Conflict, configuredModel } from "./draft";
import { rank, evaluate } from "./engine";
import { snapshot } from "../../config/outbound";
import { OutreachSchema, type Outreach } from "../../types/outreach";
import { Detail, type Network } from "../../types/outbound";
import type { GenerateOutreachRequest } from "../../types/api";
import { encode, hash, safePath } from "../knowledge/filesystem";
import { MissingRecord } from "../knowledge/retrieval";

export const demoClock = () => Date.parse(snapshot);
// Publish only complete files. A second worker cannot overwrite the winning company's draft.
function publishOnce(root: string, key: string, row: Outreach) {
  fs.mkdirSync(root, { recursive: true, mode: 0o700 });
  const temp = safePath(root, randomUUID() + ".tmp");
  fs.writeFileSync(temp, encode(row), { mode: 0o600, flag: "wx" });
  try {
    fs.linkSync(temp, safePath(root, key));
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "EEXIST") throw new Conflict("Already reserved");
    throw e;
  } finally {
    fs.unlinkSync(temp);
  }
}
export function outboundStore(
  root: string,
  clock = demoClock,
  base: Network = buildNetwork(),
  getModel: typeof configuredModel = () => undefined,
) {
  const key = (company: string) => "owner_" + hash(company) + ".json";
  function state() {
    if (readOnly()) return base;
    const saved: Outreach[] = [];
    for (const company of new Set(base.prospects.map((p) => p.company_id))) {
      if (!company) continue;
      const file = safePath(root, key(company));
      if (!fs.existsSync(file)) continue;
      const row = OutreachSchema.parse(JSON.parse(fs.readFileSync(file, "utf8")));
      if (
        !base.prospects.some((p) => p.prospect_id === row.prospect_id && p.company_id === company)
      )
        throw new Conflict();
      const approved = safePath(root, "approved_" + row.outreach_id + ".json");
      if (fs.existsSync(approved)) row.approval_status = "approved";
      saved.push(row);
    }
    return { ...base, outreach: [...base.outreach, ...saved] };
  }
  function detail(id: string, d = state()) {
    const prospect = d.prospects.find((p) => p.prospect_id === id);
    if (!prospect) throw new MissingRecord("Unknown prospect");
    const own = (x: { prospect_id: string }) => x.prospect_id === id;
    return Detail.parse({
      prospect,
      opportunity: evaluate(d, prospect, clock()),
      relationships: d.relationships.filter(own),
      buying_signals: d.buying_signals.filter(own),
      evidence: d.evidence.filter(own),
      outreach: d.outreach.filter(own),
    });
  }
  function allowed(request: GenerateOutreachRequest) {
    const { prospect, opportunity: o } = detail(request.prospect_id);
    if (
      o.decision !== "CONTACT" ||
      o.recommended_sender?.employee_id !== request.employee_id ||
      o.recommendation.recommendation_id !== request.recommendation_id ||
      !prospect.company_id
    )
      throw new Conflict("Contact blocked");
    return { company: prospect.company_id, o };
  }
  async function generate(req: GenerateOutreachRequest) {
    if (readOnly()) throw new Conflict();
    const { o, company } = allowed(req);
    const row = await compose(o, req.channel, new Date(clock()).toISOString(), getModel());
    const check = allowed(req);
    if (check.o.why_now !== o.why_now || check.company !== company) throw new Conflict();
    publishOnce(root, key(company), row);
    return row;
  }
  function approve(id: string) {
    if (readOnly()) throw new Conflict();
    const d = state(),
      row = d.outreach.find((o) => o.outreach_id === id);
    if (!row) throw new MissingRecord("Unknown draft");
    if (
      base.outreach.some((o) => o.outreach_id === id) ||
      row.approval_status !== "pending" ||
      row.delivery_status !== "draft" ||
      row.sent_at
    )
      throw new Conflict();
    const { opportunity: o } = detail(row.prospect_id, {
      ...d,
      outreach: d.outreach.filter((x) => x.outreach_id !== id),
    });
    if (
      !o.recommended_sender ||
      o.decision !== "CONTACT" ||
      o.recommended_sender.employee_id !== row.employee_id ||
      o.recommendation.recommendation_id !== row.recommendation_id ||
      !o.why_now ||
      !row.message.includes(o.why_now)
    )
      throw new Conflict();
    const approved = OutreachSchema.parse({ ...row, approval_status: "approved" });
    publishOnce(root, "approved_" + id + ".json", approved);
    return approved;
  }
  return { state, detail, generate, approve, ranked: () => rank(state(), clock()) };
}
export type Store = ReturnType<typeof outboundStore>;
export function localStore() {
  return outboundStore(
    path.join(tmpdir(), "metrik-demo-" + hash(process.cwd() + snapshot).slice(0, 20)),
    demoClock,
    buildNetwork(),
    configuredModel,
  );
}
