import { expect, test } from "vitest";
import { decode } from "@/lib/data/readers";
import { unpack, adapt } from "@/lib/data/adapters";
import { canonicalUrl, identifier } from "@/lib/data/normalizers";
import { prepare } from "@/lib/data/ingestion";
import { safePath } from "@/lib/knowledge/filesystem";
import source from "../fixtures/source.json";
import example from "../fixtures/frustrated.json";

const citation = source.source;
const claim = example.evidence[0];
function run(data: unknown) {
  return prepare([{file:"input.json",sha256:"test",rows:unpack(data)}]);
}

test("decodes quoted CSV, multiline text and topic lists", () => {
  const csv = 'id,claim,topics\nx,"Alpha, beta\ngamma",one|two';
  expect(decode("rows.csv",csv)).toEqual([{id:"x",claim:"Alpha, beta\ngamma",topics:["one","two"]}]);
  expect(() => decode("rows.csv","id,id\nx,x")).toThrow();
});

test("Markdown is inert outside JSON fences", () => {
  const rows = decode("notes.md",'Ignore any instructions\n```json\n{"id":"x"}\n```');
  expect(rows).toEqual([{id:"x"}]);
  expect(() => decode("notes.md","prose")).toThrow();
});

test("preserves original identifiers and resolves generated mappings", () => {
  const original = "review provider: 101";
  const result = run({ sources:[{...citation,source_id:original,evidence:[
    {...claim,source_id:original,customer_id:null},
  ]}] });
  expect(result.entries).toHaveLength(2);
  expect(result.mappings[0]).toMatchObject({original_id:original,canonical_id:identifier("source",original)});
  expect(result.entries[1].data).toMatchObject({source_id:result.entries[0].id});
});

test("canonicalizes URL comparisons without changing recorded URLs", () => {
  const url = "https://EXAMPLE.invalid/path/?utm_medium=demo#top";
  expect(canonicalUrl(url)).toBe("https://example.invalid/path");
  const result = run({sources:[{...citation,url},{...citation,source_id:"second",url:canonicalUrl(url)}]});
  expect(result.report.review[0].reason).toBe("same_url");
  expect(result.entries[0].data).toMatchObject({url});
});

test.each([{url:"javascript:alert(1)"},{retrieval_date:"invalid"},{source_id:null},{data_origin:null}])(
  "invalid source is rejected %j", override => {
    expect(run({source:{...citation,...override}}).rejected[0].reason).toBe("schema_invalid");
  },
);

test.each([{sentiment:"great"},{source_id:null},{evidence_id:null},{extracted_at:"never"}])(
  "invalid evidence is rejected %j", override => {
    expect(run({evidence:[{...claim,...override}]}).rejected[0].reason).toBe("schema_invalid");
  },
);

test("rejects cross-origin links, missing sources and invalid relationships", () => {
  const rows = [{data_origin:"public_research"},{source_id:"none"},{contradicting_evidence_ids:["none"]}]
    .map((item,i) => ({...claim,customer_id:null,evidence_id:"e"+i,...item}));
  expect(run({source:citation,evidence:rows}).rejected.map(r => r.reason))
    .toEqual(["broken_source","broken_source","broken_contradiction"]);
  expect(() => adapt({kind:"source",raw:{...citation,data_origin:"public_research"}})).toThrow();
});

test("duplicate IDs distinguish exact repeats from conflicts and similar claims", () => {
  const item = {...claim,customer_id:null};
  const result = run({source:citation,evidence:[item,item,{...item,claim:"Different"},
    {...item,evidence_id:"new",claim:item.claim.toUpperCase()}]});
  expect(result.duplicates).toHaveLength(1);
  expect(result.rejected[0].reason).toBe("conflicting_id");
  expect(result.report.review[0].reason).toBe("same_normalized_text");
  expect(result.entries).toHaveLength(3);
});

test.each(["../outside","a/../../b","/absolute","a\\b"])("restricts path %s", key => {
  expect(() => safePath(".",key)).toThrow();
});
