import scenarios from "./scenarios.json";
import {FactsSchema} from "../../src/types/value";
import {assessValue} from "../../src/lib/intelligence/value-realisation";
import {valueMatrix} from "../../src/lib/intelligence/value-matrix";
import {negativeICP} from "../../src/lib/segmentation/negative-icp";
import {recommendWorkflows} from "../../src/lib/intelligence/workflow-recommender";
import {getUseCases} from "../../src/lib/knowledge/part5/tools";

export function evaluate() {
  const cases=getUseCases();
  return scenarios.map(row=>{
    const f=FactsSchema.parse(row.input),v=assessValue(f),matrix=valueMatrix(f),diagnosis=negativeICP(f);
    const outputs:Record<string,string>={
      matrix:matrix.classification,value:v.value_classification,diagnosis:diagnosis.classification,
      economics:v.value_classification+"/"+diagnosis.classification,
      report:v.value_evidence_type+"/"+f.customer_status,complaint:diagnosis.classification+"/"+f.customer_status,
      workflows:recommendWorkflows(f,cases).map(w=>w.use_case_id).sort().join(","),
    };
    const actual=outputs[row.test],expected=row.test==="workflows"?row.expected.split(",").sort().join(","):row.expected;
    return {case:row.case,expected,actual,pass:expected===actual,explanation:row.test==="matrix"?matrix.interpretation:
      row.test==="workflows"?"Suggested from published precedents.":v.explanation};
  });
}
