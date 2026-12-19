# Maciej • METRIK browser checks

Run this extracted folder separately on the frontend laptop. It has its own lockfile and Playwright runner. Do not copy it into the application or start a second backend. No credentials, real accounts or model calls are needed.

## 1. Connect the existing frontend

Keep the backend on port 3001. Use the Part 9 server proxy and the original demo.crt and demo.token, stored outside the project. Join the same trusted network. From your frontend root in a fresh terminal, use the IP confirmed by the operator.

```sh
export NODE_EXTRA_CA_CERTS="$HOME/.metrik-demo/demo.crt"
export METRIK_AGENT_URL="https://172.20.10.2:3001"
export METRIK_DEMO_TOKEN="$(cat "$HOME/.metrik-demo/demo.token")"
npm run dev -- --hostname 127.0.0.1 --port 3000
```

If already connected, keep it running. Do not set these variables in the browser or test runner. Port 3003 is excluded from testing. Never disable TLS verification.

## 2. Install in this folder

Use Node 22 or 24, npm and a separate terminal. The test runner is pinned to @playwright/test 1.62.0.

```sh
npm ci
npx playwright install chromium
npm run list
npm run preflight
```

Alternatively use installed Chrome with `export METRIK_BROWSER=chrome` instead of installing Chromium. The default frontend is http://127.0.0.1:3000. Set METRIK_FRONTEND_URL to your local frontend origin if different. Use a fresh browser session with the synthetic preview selected by default.

Preflight checks the METRIK HTML and sends a non-billable Hello through the frontend proxy. The tests stop before opening a browser unless the backend returns DEMO_OFFLINE and a complete SDK stream. A successful preflight or list command does not mean any UI test passed. Do not switch upstream during a run.

## 3. Bind to the actual DOM

These selectors are proposed mappings. The integrated frontend was unavailable to the test author. Run `npm run inspect`, use Pick locator and map selectors.json to existing visible controls. Use CSS, Playwright text selectors or role selectors. No frontend code changes are required. Save changes in this folder only. Resume to close the inspector.

Each case starts at / in a clean browser context. Navigation keys open the matching screen. Profile and detail keys scope content. Timeline items must match the four chronological C1 events. The simulator expects numeric or range inputs and a percentage from 0 to 100. Leave apply empty for instant updates or map the recalculate button. Map opportunity to ranked rows and draft to every generation control. Keep River Studio visible in the list. Map reply only to assistant text, excluding user messages, activity and citation panels. Ensure the analyst and consultant controls open their own modes. If the screen flow itself differs, adjust navigation in demo.spec.mjs without relaxing numerical, evidence or permission expectations. A missing control or mapping is an unresolved test, never a pass.

## 4. Run and review

```sh
npm test -- --headed
npm test -- --grep 'analyst|consultant'
npm run report
```

The default command runs all 14 cases serially. Run the full suite before reporting counts. HTML results appear under report and failed screenshots under test-results. Keep artifacts private. No traces or video are collected. Do not share token files or browser storage. Record the browser, frontend revision, tested URL, pass/fail/blocked counts and failing case IDs.

Cases cover dashboard MRR, profile evidence, comparison, timeline, SSE events and rendering, consultant projection, cross-mode isolation, simulator, Reverse ICP, ranked sender, duplicate contact prevention, impact, response labelling and network failure/retry. Only the network failure case intentionally aborts chat. Outbound POSTs are always blocked. The duplicate case verifies UI prevention in a read-only demo, without reserving or sending. The stream check verifies real events and rendered results. It does not measure TCP packet boundaries.

## Troubleshooting

- Connection refused means check the frontend dev server and chosen origin. A 404 for /api/chat means check the proxy route.
- 401 or 502 means confirm the IP, pairing token, certificate and server restart. Verify both laptops can communicate on the hotspot. A 403 can indicate a non-loopback frontend origin.
- A configured live provider blocks this suite. Restore 3001 and restart the frontend process with the original pairing.
- For a disconnected demo, open the static dashboard and use metrik-demo-questions.json from the previous FINAL handoff. Label the answer as recorded and keep its capture type visible.
