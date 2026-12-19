import { readOnly } from "../agents/demo-access";
import { z } from "zod";
import * as api from "../../types/api";
import { ProspectDetailResponse, OutreachListResponse, RankedResponse } from "../../types/outbound";
import { EmployeeSchema } from "../../types/employee";
import { ProspectSchema } from "../../types/prospect";
import { EntityIdSchema as id } from "../../types/common";
import { localStore, type Store } from "./store";
import { Conflict } from "./draft";
import { MissingRecord } from "../knowledge/retrieval";

type Route = "employees" | "prospects" | "detail" | "outreach" | "generate" | "approve";
const responses = {
  employees: api.EmployeesResponseSchema,
  prospects: api.ProspectsResponseSchema,
  detail: ProspectDetailResponse,
  outreach: OutreachListResponse,
  generate: api.GenerateOutreachResponseSchema,
  approve: api.ApproveOutreachResponseSchema,
};
const paging = {
  page: z.coerce.number().int().positive().default(1),
  page_size: z.coerce.number().int().min(1).max(100).default(20),
  sort_order: z.enum(["asc", "desc"]).default("asc"),
};
const query = {
  employees: z.strictObject({
    ...paging,
    sort_by: api.EmployeesRequestSchema.shape.sort_by,
    department: z.string().optional(),
  }),
  prospects: z.strictObject({
    ...paging,
    sort_by: api.ProspectsRequestSchema.shape.sort_by,
    ...api.ProspectsRequestSchema.shape.filters.unwrap().shape,
  }),
  outreach: z.strictObject({
    ...paging,
    sort_by: z.enum(["outreach_id", "created_at"]).optional(),
    prospect_id: id.optional(),
    employee_id: id.optional(),
  }),
};
export async function handle(
  route: Route,
  req: Request,
  subject?: string,
  store: Store = localStore(),
) {
  const meta: api.ApiMeta = {
    schema_version: "1.0.0",
    dataset_scope: "preview_v2",
    data_origins: ["synthetic"],
    source_ids: [],
    pagination: null,
  };
  function error(status: number, code: api.ApiError["code"], message: string) {
    return Response.json(
      api.ApiFailureSchema.parse({
        success: false,
        data: null,
        error: { code, message },
        meta: { ...meta, pagination: null },
      }),
      { status },
    );
  }
  function ok(data: unknown) {
    return Response.json(responses[route].parse({ success: true, data, error: null, meta }), {
      headers: { "cache-control": "no-store" },
    });
  }
  try {
    const q = new URL(req.url).searchParams;
    if (
      q.size !== new Set(q.keys()).size ||
      (q.has("dataset_scope") && q.get("dataset_scope") !== "preview_v2") ||
      (q.has("data_origin") && q.get("data_origin") !== "synthetic")
    )
      return error(400, "invalid_request", "Expected synthetic preview");
    q.delete("dataset_scope");
    q.delete("data_origin");
    if (route === "generate" || route === "approve") {
      if (readOnly())
        return error(403, "forbidden", "Read-only demo. Draft ownership requires a durable store.");
      if (
        q.size ||
        req.method !== "POST" ||
        !req.headers.get("content-type")?.startsWith("application/json")
      )
        return error(400, "invalid_request", "Expected JSON");
      if (Number(req.headers.get("content-length")) > 2048)
        return error(413, "invalid_request", "Body too large");
      const raw = await req.text();
      if (raw.length > 2048) return error(413, "invalid_request", "Body too large");
      const body = JSON.parse(raw);
      if (route === "approve")
        return ok(store.approve(api.ApproveOutreachRequestSchema.parse(body).outreach_id));
      const input = api.GenerateOutreachRequestSchema.extend({
        channel: z.enum(["email", "linkedin", "message"]),
      }).parse(body);
      return ok(await store.generate(input));
    }
    if (route === "detail") {
      if (q.size) return error(400, "invalid_request", "Unexpected query");
      return ok(store.detail(id.parse(subject)));
    }
    if (route === "prospects" && q.get("view") === "ranked") {
      q.delete("view");
      const { page, page_size, decision } = z
        .strictObject({
          page: paging.page,
          page_size: paging.page_size,
          decision: z.enum(["CONTACT", "MONITOR", "DO_NOT_CONTACT", "INVESTIGATE"]).optional(),
        })
        .parse(Object.fromEntries(q));
      const ranked = store.ranked().filter((x) => !decision || x.decision === decision);
      meta.pagination = { page, page_size, total: ranked.length };
      return Response.json(
        RankedResponse.parse({
          success: true,
          error: null,
          meta,
          data: ranked.slice((page - 1) * page_size, page * page_size),
        }),
        { headers: { "cache-control": "no-store" } },
      );
    }
    const f = query[route].parse(Object.fromEntries(q));
    const d = store.state();
    let rows: Record<string, unknown>[] =
      route === "employees"
        ? d.employees.map((e) => EmployeeSchema.strip().parse(e))
        : route === "prospects"
          ? d.prospects.map((p) => ProspectSchema.strip().parse(p))
          : d.outreach;
    for (const [key, value] of Object.entries(f))
      if (!Object.hasOwn(paging, key) && key !== "sort_by")
        rows = rows.filter((row) => row[key] === value);
    const key = f.sort_by;
    if (key)
      rows.sort(
        (a, b) =>
          String(a[key]).localeCompare(String(b[key]), "en", { numeric: true }) *
          (f.sort_order === "asc" ? 1 : -1),
      );
    meta.pagination = { page: f.page, page_size: f.page_size, total: rows.length };
    return ok(rows.slice((f.page - 1) * f.page_size, f.page * f.page_size));
  } catch (e) {
    if (e instanceof MissingRecord) return error(404, "not_found", "Unknown demo reference");
    if (e instanceof Conflict)
      return error(
        409,
        "conflict",
        "Ownership, contact policy or approval state prevents this action",
      );
    if (e instanceof z.ZodError || e instanceof SyntaxError)
      return error(400, "invalid_request", "Invalid request fields");
    return error(500, "internal_error", "Outbound data unavailable");
  }
}
