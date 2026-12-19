# METRIK integrated demo

Use Node 22 or 24 and npm. From this frontend directory run `npm ci` on a fresh checkout. Keep the existing METRIK backend running on loopback port 3001. Create a local, ignored `.env.local` with this server variable.

```dotenv
METRIK_AGENT_URL=http://127.0.0.1:3001
```

Leave METRIK_API_URL unset. A broad rewrite bypasses the protected chat adapter. No API key is needed here. Start with `npm run dev -- --hostname 127.0.0.1 --port 3000`. Open http://localhost:3000. Use `npm run lint`, `npx tsc --noEmit` and `npm run build` for verification. A separate local production check can use `npm start -- --hostname 127.0.0.1 --port 3002`.

## Jury walkthrough

1. Compare Cedar and Atlas on Overview. Both use 28,000 credits. Show the difference in task success and two-cost contribution. Active MRR excludes all five cancelled accounts.
2. Open Atlas, expand V1 and review the timeline. Ask Metrik how much profit Atlas generates. Expand a source to inspect its scope and calculation basis.
3. Switch to Consultant. The conversation resets and binds to synthetic Cedar. Ask what happens at ten employees and 20% lower consumption per user. Reproduce the projection in Simulator with Cedar selected.
4. Open Intelligence and inspect the Protect recommendations. Expand the public research section for separately sourced workflows. In Reverse ICP compare Agency and Software coverage before interpreting the margins.
5. In Outbound, inspect Canvas & Co and Lina. Approve a draft locally, then edit it to reset approval. River Studio has an active draft and no additional contact action. Reload to clear local changes. No messages are sent.
6. In Business impact change one assumption at a time. The separate portfolio presets are frozen. Avoid adding exposure, estimates and capacity value to active MRR.

## Data and fallback

Customer and segment views use the v3 preview snapshot. Public evidence remains separately labelled. Outbound uses v4. Impact uses v5 and the hypothetical scenario inputs. Only the chat panel requires the streaming backend for interactive investigation. The same-origin proxy forwards SDK events without exposing credentials. Scope and mode changes clear the conversation. Use the actual response label. With the current offline server the analyst and consultant both return deterministic responses.

If chat fails, check the backend with `npm run demo:health` from its root and retry the question. Static views still work. With METRIK_AGENT_URL removed and the frontend restarted the local recorded-example handler is available for rehearsal. Do not describe recorded examples as live inference.

For the browser suite, run `npm run preflight` and `npm test` from the backend's tests/e2e directory after installing its locked dependencies and Chromium. The suite requires offline inference. See its README-FIRST.md for installation.
