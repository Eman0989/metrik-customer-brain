# METRIK operator runbook

## Before presenting

The existing deterministic listener is running. Leave its terminal and pairing intact. Confirm the trusted network, prevent sleep, and run from the backend Mac:

```sh
cd "/Users/mac/Desktop/AI video editor "
source "./activate.sh"
cd "08_Engine/metrik"
ipconfig getifaddr en0
openssl x509 -in "/private/tmp/metrik-pair-rIFDJS/demo.crt" -noout -enddate
npm run demo:health
```

Expect 172.20.10.2, 24 preview accounts, 58 public records and DEMO_OFFLINE. The original certificate expires 20 December 2026 at 15:11:05 Warsaw time. If the IP changes or the certificate expires, schedule a new pairing before the demo. Only after the old server has stopped, start the offline server with `node "scripts/demo.mjs" "$(ipconfig getifaddr en0)"` using the existing build. A fresh launch generates a fresh pair. Never rebuild in the active server directory during a demo.

Health checks local HTML and the same-origin proxy too. A nonzero result with only Frontend BLOCKED is expected on the backend laptop while the UI runs elsewhere. Maciej must check his own proxy using the standalone suite. See ../tests/e2e/README-FIRST.md and ../tests/e2e/CHECKLIST.md for browser setup, rehearsal and disconnected fallback. Test selectors remain provisional.

## Temporary paid session

Both smoke calls are spent. Obtain fresh approval before starting another paid session. Keep 3001 up. From the backend root, after approval for two calls, run in a separate terminal:

```sh
METRIK_LIVE_BUDGET=2 node "scripts/demo.mjs" "$(ipconfig getifaddr en0)" --live
```

Use the approved count only. Each launch starts a new counter. Provider requests can outnumber questions. The key stays in the server environment or .env.local. The launcher selects direct OpenAI gpt-5.4-mini, authenticated port 3003 and read-only operation. Privately transfer only the new demo.crt and demo.token to Maciej's ~/.metrik-live folder with restricted permissions. Keep ~/.metrik-demo untouched. In a separate backend terminal set METRIK_TOKEN_FILE to that live directory's absolute demo.token path and run `METRIK_HEALTH_URL=http://127.0.0.1:3003 npm run demo:health` with that variable exported. CONFIGURED_UNPROVEN means the greeting did not exercise the provider. Only a completed live_ai status confirms live inference.

Maciej stops only his frontend and runs from its root:

```sh
export METRIK_AGENT_URL="https://172.20.10.2:3003"
export NODE_EXTRA_CA_CERTS="$HOME/.metrik-live/demo.crt"
export METRIK_DEMO_TOKEN="$(cat "$HOME/.metrik-live/demo.token")"
npm run dev -- --hostname 127.0.0.1 --port 3000
```

To revert, stop the frontend, repeat with port 3001 and .metrik-demo in both paths, then Ctrl-C only the 3003 launcher. Recheck offline preflight. Never use public browser variables, disable TLS verification or route automation to live mode.

## Protected preview

CLI authentication succeeded. No project was linked or present in the active team. From the repository run `npx vercel link` and select the intended team and project. Enable Preview Deployment Protection before upload. Set Preview METRIK_REQUIRE_AUTH=1, METRIK_READ_ONLY=1, METRIK_DEMO_OFFLINE=1, METRIK_OUTBOUND_AI=disabled and a separate sensitive METRIK_DEMO_TOKEN of at least 32 random characters. Keep paid keys absent for offline rehearsals. Follow part9-frontend-integration.md for server-only provider settings and platform limits before any paid use. Use `npx vercel deploy` for preview only after protection is confirmed. Verify anonymous denial, authorised evidence retrieval, both chat scopes, isolation and blocked writes on that URL. A local build does not verify hosting.
