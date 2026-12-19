# Maciej • Start here

1. Unzip the original HANDOFF, then PART7, then FINAL into separate folders. Merge src and docs in that order into a working copy. Preserve the earlier package files, UI and custom code. Compare existing files before replacing them. Use the included src/mocks JSON, src/types, src/lib/profitability and src/lib/integrations/chat-transport.ts. Copy docs/examples/part9/chat-proxy.ts to your frontend src/app/api/chat/route.ts only if absent. Otherwise merge the POST handler. Never put this proxy on the backend. No new dependencies. The previous handoff uses ai 7.1.15 and zod 4.6.7, JSON imports and @/* mapped to src/*.
2. On the backend Mac use METRIK_AGENT_URL=http://127.0.0.1:3001. On a separate laptop join the same trusted network. Obtain the pairing files privately and place them in $HOME/.metrik-demo outside your project. Never put them in public or NEXT_PUBLIC variables. The attached frontend-config.txt is a template only.
3. Start the frontend from its project root. On a separate laptop run the following in a fresh terminal without shell tracing. The certificate must be loaded at process startup.

```sh
chmod 600 "$HOME/.metrik-demo/demo.token"
export NODE_EXTRA_CA_CERTS="$HOME/.metrik-demo/demo.crt"
export METRIK_AGENT_URL="https://172.20.10.2:3001"
export METRIK_DEMO_TOKEN="$(cat "$HOME/.metrik-demo/demo.token")"
npm run dev -- --hostname 127.0.0.1 --port 3000
```

4. Open http://127.0.0.1:3000. Use the same-origin chat transport. No browser CORS changes or OpenAI key are needed. The backend operator’s restart instructions and the data map are in [the integration guide](docs/part9-frontend-integration.md).
5. From a second terminal in your frontend project, run each request independently. Look for activity, text, citations, actions, status and finish. The current backend is intentionally offline for inference.

```sh
node -p 'JSON.stringify(require("./src/mocks/metrik-demo-questions.json").find(x=>x.id==="A01").request)' | curl -NsS -H 'Content-Type: application/json' --data-binary @- http://127.0.0.1:3000/api/chat
node -p 'JSON.stringify(require("./src/mocks/metrik-demo-questions.json").find(x=>x.id==="B04").request)' | curl -NsS -H 'Content-Type: application/json' --data-binary @- http://127.0.0.1:3000/api/chat
```

6. Keep v3 for customers, v4 data.part7 for outbound and v5 data.part8 for the original impact snapshot. Render the separate metrik-impact-scenarios.json cases as hypothetical. Use the guide’s accountScenarios example for editable inputs. Format cents once. Do not show a combined revenue total.
7. If disconnected, check the hotspot IP, certificate expiry, token and port. Restart the frontend after any change. Never disable TLS verification. If pairing fails, show the static dashboard and expected_answer labelled “Recorded example” with capture_kind. Clear old chat state on mode switches. A refusal has no confidential evidence. No messages are sent.

Verify this extracted directory before merging with shasum -a 256 -c SHA256SUMS-FINAL.
