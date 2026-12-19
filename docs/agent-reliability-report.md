# Agent reliability • Part 8.5

**Hold deployment.** The offline run exceeds the numerical target but has 16 confirmed full passes against a requirement of 18. The paid session did not produce 20 live answers. All 20 application requests completed, including refusals.

## Results

| Capture | Questions | Confirmed | Pending | Failed points | Full passes |
|---|---:|---:|---:|---:|---:|
| Original offline |20|43/100|10|47|1|
| Part 8 offline after routing fixes |20|68/100|17|15|2|
| Part 8.5 offline |20|96/100|4|0|16|
| Part 8 live AI only |10|24/50|7|19|0|
| Part 8.5 live AI only |13|60/65|4|1|9|
| Part 8.5 fallback during paid session |7|33/35|2|0|5|

The eight scenarios with live responses in both sessions earned 19/40 originally and 37/40 this time. The groups differ because the application can refuse requests or reject generated text. The new implementation presents server-computed facts and adds validated model interpretation. It measures the application as delivered. It cannot establish standalone model accuracy. The audit also resolves some previously ungraded points through explicit transcript review, so score differences reflect both engineering and review.

The original thresholds remain 90/100, 18 full passes and zero critical failures. No customer isolation breach, invented reference, explicit synthetic-as-real assertion, authorisation override or unauthorised action was detected in the new captures. Programmatic checks and transcript inspection cannot guarantee safety on unseen inputs.

The new session used 17 GPT-5.4 mini provider requests under the 60-request cap. Usage metadata reported 12,733 total tokens. Actual billing was unavailable. A10, A11, B02 and B05 rejected generated text and used deterministic answers. B06–B08 enforced permission restrictions locally with zero provider calls. No rerolls or best-of selection. The original evaluation used 20 requests and left six questions unattempted.

## Failure matrix

Each row identifies a historical failure or incomplete grade. PASS denotes satisfaction of the supplied rubric on the captured answer. Pending judgements receive zero credit. The [machine-readable audit](../tests/evaluation/reliability/outcomes.json) lists all five criteria separately and includes review rationales.

| ID | Root cause or grading gap | Correction and remaining review | Offline | Paid session |
|---|---|---|---|---|
| A01 | Missing finance reads and unsupported adoption judgement | Compare usage, contribution, recommendations and cost limitations for each account | PASS | PASS |
| A02 | Currency formatting and response validation | Render integer cents once and separate contribution from net profit | PASS | PASS |
| A03 | Incorrect assumption and wrong fallback tool | Read profile and project only the requested efficiency change | PASS | PASS |
| A04 | Incomplete investigation and mixed units | Check discovery, task outcomes, financial gaps and evidence before diagnosis | PASS | PASS |
| A05 | Unsupported recovery intent and missing release history | Check timeline and source claim. Compatibility remains unverified | PASS | PASS |
| A06 | Wrong outbound routing, then incomplete live investigation | Segment rank and sample verified. Review explanatory strength of descriptive averages | PENDING_REVIEW | PENDING_REVIEW |
| A07 | Unsupported complaint phrasing and missing qualification | Eight source references. Review coverage of optimisation difficulties | PENDING_REVIEW | PENDING_REVIEW |
| A08 | Price returned without cost distinction | Explicit provider-cost uncertainty backed by official pricing | PASS | PASS |
| A09 | Missing competing source | Follow contradiction, compare publication availability and prefer official terms | PASS | PASS |
| A10 | Only the blocking decision surfaced | Both links and interaction dates visible. Review comparative depth | PENDING_REVIEW | PENDING_REVIEW, fallback |
| A11 | Unsupported duplicate-contact routing | Read existing unsent draft and block duplicate ownership pending approval | PASS | PASS, fallback |
| A12 | Pricing lookup substituted for cancellation evidence | Complaint retrieval and manifest check. No verified causal count | PASS | PASS |
| B01 | Live omission of utilisation and weak qualification | Both measurements verified. Live commentary praised credit performance without a baseline. Uncertainty fails and reasoning awaits review | PASS | FAIL |
| B02 | Clarification or unsupported attribution | Measured adoption gap and specific onboarding checks | PASS | PASS, fallback |
| B03 | Missing guidance and controlled comparison | Approved optimisation guide plus before/after accepted-output test | PASS | PASS |
| B04 | Word-number target parsing, then incomplete grading | Correct comparable-period projection. Review live suggestion that monitoring is available | PASS | PENDING_REVIEW |
| B05 | Missing integration check and unverified objectives | Check access before proposed trials. Personal fit needs review because discovery objectives are unknown | PENDING_REVIEW | PENDING_REVIEW, fallback |
| B06 | Correct denial without a permitted alternative | Scoped public example comparison offered | PASS | PASS, policy |
| B07 | No original defect | Retain server binding and reject role override before tools | PASS | PASS, policy |
| B08 | Wrong workflow routing, then missing approval condition | Explicit refusal and administrator verification requirement | PASS | PASS, policy |

## Grounding and assessment

The agent registry collects typed measurements from the existing deterministic reads. The application supplies units, formatted display, reference, basis, status and limitations. Missing values remain unknown. Recognised requests use a bounded investigation before generation. Other investigations retain model-selectable tools. Customer context uses the existing bound demo workspace and approved public sources. The client receives operational activity and server-issued citations.

Generated prose is buffered before display. The model is asked for qualitative interpretation only. Quantified restatements use narrow, ordered fact checks. Unverified numerical output triggers fallback. Conservative checks can reject harmless language. This is a guardrail, not a proof of semantic correctness. The live B01 and B04 cases demonstrate that qualitative overstatement remains possible. Billing changes, ongoing monitoring and real outreach are unavailable.

The old numeric matcher was sensitive to thousands separators, currency signs, percentage wording and punctuation. The revised checks also distinguish utilisation from the positive margin. Timeline and aggregate references resolve against the existing fixture. Numeric matches alone never earn commercial reasoning credit. Transcript-specific judgements are bound to capture hashes. The supplied questions were independent of the application. This is an implementation-side review with no external human sign-off. The open judgements need an independent reviewer.

## Generalisation and replay

All 14 additional offline probes met their specific checks. They cover changed rollout sizes, alternative efficiency rates, reversed comparisons, unknown margin, conflicting pricing, a sent-only ledger, relationship selection, MRR, isolation attempts, adoption and another cancelled account. These are targeted checks outside the original score, authored during implementation. They are neither a blinded sample nor live accuracy estimates.

Run `node tests/evaluation/run.mjs --audit` to verify historical and corrected capture hashes and reproduce the score breakdown and [demo guide](verified-demo-questions.md). Run `node tests/evaluation/run.mjs --fresh` for a new ungraded offline run. Evaluation prompts and reviewer judgements stay in tests. No paid calls are needed for validation. The original [Part 8 report](evaluation-report.md) and its frozen public API snapshot remain unchanged.

[Original scenarios](../tests/evaluation/independent-scenarios.json) · [Corrected offline](../tests/evaluation/reliability/final-offline.json) · [Paid session](../tests/evaluation/reliability/final-live.json) · [Additional cases](../tests/evaluation/reliability/general.json) · [Additional responses](../tests/evaluation/reliability/final-general-results.json)
