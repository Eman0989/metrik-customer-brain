import { DataOriginSchema, EntityIdSchema, EvidenceSchema, MemoryEventSchema, type DataOrigin } from "../../types";
import { read } from "../knowledge/filesystem";
import { brainRoot } from "../knowledge/manifest";
import { MissingRecord } from "../knowledge/retrieval";
import { buildCustomerProfile } from "./profile-builder";

export function customerIds(origin:DataOrigin) {
  DataOriginSchema.parse(origin);
  if (origin !== "synthetic") return [];
  return EntityIdSchema.array().parse(read(brainRoot(process.cwd()),"customers/synthetic.json"));
}

function document(id:string, origin:DataOrigin, file:string) {
  EntityIdSchema.parse(id);
  if (!customerIds(origin).includes(id)) throw new MissingRecord("Unknown customer");
  return read(brainRoot(process.cwd()),"customers/"+id+"/"+file+".json");
}

export function getCustomerProfile(id:string,origin:DataOrigin="public_research") {
  const profile = buildCustomerProfile(document(id,origin,"profile"));
  if (profile.data_origin!==origin || profile.customer.customer_id!==id) throw Error("Profile mismatch");
  return profile;
}
export function getCustomerTimeline(id:string,origin:DataOrigin="public_research") {
  return MemoryEventSchema.array().parse(document(id,origin,"timeline")).map(event=>{
    if (event.customer_id!==id || event.data_origin!==origin) throw Error("Timeline mismatch");
    return event;
  });
}
export function getCustomerEvidence(id:string,origin:DataOrigin="public_research") {
  return EvidenceSchema.array().parse(document(id,origin,"evidence")).map(e=>{
    if (e.customer_id!==id || e.data_origin!==origin) throw Error("Evidence mismatch");
    return e;
  });
}
export function getCustomerHistory(id:string,origin:DataOrigin="public_research") {
  return {profile:getCustomerProfile(id,origin),timeline:getCustomerTimeline(id,origin),
    evidence:getCustomerEvidence(id,origin)};
}
