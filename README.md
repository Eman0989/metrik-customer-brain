# METRIK

METRIK helps a team decide which customers need help, which workflows to expand and when an employee introduction makes sense. This private hackathon submission combines Maciej’s interface with the Customer Brain in a single Next.js application. The hosted app uses its own API routes and bundled research. No laptop or external development server is needed.

## Five-minute walkthrough

1. **Overview** compares two accounts with identical credit usage. Look at task success and monthly contribution before deciding what to do.
2. **Customers** opens the account history, financial coverage, evidence and suggested workflows. Missing values appear as dashes. Historical contributions remain separate.
3. **Intelligence** groups actions into Protect, Grow, Recover and Investigate. Expand a recommendation for its basis and limitations.
4. **Reverse ICP** compares observed segment margins and identifies coverage gaps. **Outbound** shows ranked prospects, employee connections, contact restrictions and editable drafts. Try Canvas & Co and River Studio. Approval is local and sends nothing.
5. **Simulator** projects capacity under different rollout assumptions. **Business impact** separates revenue exposure, growth, recovery and labour capacity.
6. **Ask Metrik** switches between the internal analyst and a customer consultant bound to Cedar Studio. Switching modes resets the chat. Open sources and investigation details to check the answer.

## Run locally

Use Node.js 24 and npm. From the repository root run

```sh
npm ci
cp .env.example .env.local
npm run dev -- --hostname 127.0.0.1
```

Open [localhost:3000](http://localhost:3000). No key is required. Leave the offline and read-only flags enabled for a safe demo. For an optimized local build use `npm run build` followed by `npm start -- --hostname 127.0.0.1`. The app serves the UI and APIs on the same origin.

## Ask real questions

In Analyst, choose Demo accounts and try

- Which is our best client?
- Who is losing us money?
- Which customers should we contact today?
- Why is Atlas Works struggling?
- How can we increase revenue?

In Consultant, try

- What should my company automate first?
- Can my plan support 20 people?
- How can I tell whether the work is useful?

The analyst interprets “best” as the highest measured monthly contribution among active accounts. A missing cost excludes a customer from that ranking. Chat distinguishes AI responses, calculated answers and questions needing more information.

## Architecture

| Location | Responsibility |
| --- | --- |
| `src/app`, `src/ui` | Integrated App Router pages, components, client transport and frontend adapters |
| `src/app/api` | Same-origin financial, customer, evidence, outbound and chat endpoints |
| `src/lib/agents`, `src/lib/consultant` | Scoped tools, verification, safe customer projections, citations and AI SDK streaming |
| `src/lib/intelligence`, `src/lib/profitability`, `src/lib/simulation`, `src/lib/outbound` | Deterministic calculations and decision policies |
| `metrik-brain`, `demo/metrik-brain` | Knowledge indexes, skills, public evidence and separately scoped synthetic records |
| `src/types`, `src/mocks`, `data` | Zod contracts, preview fixtures and versioned frontend exports |
| `tests`, `docs` | Regression tests, independent evaluations and historical handoffs |

The root TypeScript aliases separate backend modules (`@/`) from UI modules (`@ui/`). Earlier handoff documents describe the previous two-server setup. Use this README for the submission. The integrated chat route executes the backend directly, without recorded-answer routing.

## Hosted access and spend controls

Public visitors get calculated answers. The presenter can visit `/demo` and enter a separately supplied high-entropy passcode to obtain a four-hour, secure, HTTP-only, same-site session. Never add keys, passcodes or session cookies to source control or client variables.

The production project uses private Vercel Blob storage and sensitive server variables `OPENAI_API_KEY` and `METRIK_JURY_PASSWORD`. The store connection supplies `BLOB_READ_WRITE_TOKEN`. Use a passcode of at least 32 random characters. The project configuration enables the synthetic public demo and disables outbound mutations. Keep `METRIK_DEMO_OFFLINE=1` to disable live inference.

For a new isolated deployment, initialise a private blob named `budget/jury-v1.json` once with `{"used":0,"recent":[]}`. Never reset or overwrite an existing deployment ledger. All instances sharing the store reserve against that same object. Only an authenticated same-origin request can enter the GPT-5.4 mini path. Each underlying OpenAI fetch requires a successful conditional ETag update. The ledger admits at most 50 lifetime reservations and eight per rolling minute. Failed calls consume their reservation. A tool-driven turn may need several calls. Missing configuration, a contested reservation, quota exhaustion or provider failure leaves the deterministic path available. The chat route also has per-instance concurrency and request limits. API credentials are never needed by the browser.

## Verification

```sh
npm run typecheck
npm run lint
npm test
npm run brain:validate
npm run build
```

For browser tests, start the offline server on port 3000, then run

```sh
npm ci --prefix tests/e2e
(cd tests/e2e && npx playwright install chromium)
npm run demo:e2e
```

The local suite checks for offline inference before running. Evaluation history under `tests/evaluation` separates recorded live and deterministic results. Do not run paid evaluations without permission.

## Data and limitations

- The demonstration uses 24 synthetic preview accounts. Public research contains 39 sources and 58 evidence records. Public complaints cannot establish cancellation rates or private usage.
- Currency values use integer USD cents. Preview contribution deducts infrastructure and support only. It does not establish full profit or customer ROI.
- Capacity, expansion, recovery and operational savings are hypothetical. Segment comparisons and outbound rankings are exploratory.
- This is a controlled hackathon demo. It does not provide production tenant authentication, live customer data, autonomous outreach or persistent approval workflows.
