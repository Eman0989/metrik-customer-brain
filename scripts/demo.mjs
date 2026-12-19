// Local demo only. A dedicated TLS listener accepts authenticated API requests on one LAN address.
import { createServer } from "node:https";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { spawn, execFileSync } from "node:child_process";
import { request } from "node:http";
import { isIPv4 } from "node:net";
import fs from "node:fs";
import path from "node:path";
const host = process.argv[2];
const live = process.argv.includes("--live");
const port = live ? 3003 : 3001;
if (live) {
  const budget = Number(process.env.METRIK_LIVE_BUDGET);
  if (!Number.isSafeInteger(budget) || budget < 1 || budget > 60)
    throw Error("Explicit approved provider budget required");
  if (fs.existsSync(".env.local")) process.loadEnvFile(".env.local");
  if (!process.env.OPENAI_API_KEY?.trim()) throw Error("Missing server-side OpenAI key");
}
if (!isIPv4(host) || !/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host))
  throw Error("Supply this Mac's private IPv4 address");
const dir = fs.mkdtempSync("/private/tmp/metrik-pair-");
const cert = path.join(dir, "demo.crt"),
  key = path.join(dir, "server.key");
execFileSync(
  "openssl",
  [
    "req",
    "-x509",
    "-newkey",
    "rsa:2048",
    "-nodes",
    "-days",
    "1",
    "-subj",
    "/CN=" + host,
    "-addext",
    "subjectAltName=IP:" + host,
    "-keyout",
    key,
    "-out",
    cert,
  ],
  { stdio: "ignore" },
);
const token = randomBytes(32).toString("hex");
fs.writeFileSync(path.join(dir, "demo.token"), token, { mode: 0o600 });
const secret = Buffer.from("Bearer " + token);
const child = spawn(
  process.execPath,
  [
    ...(live ? ["--import", "./scripts/provider-limit.mjs"] : []),
    "node_modules/next/dist/bin/next",
    "start",
    "--hostname",
    "127.0.0.1",
    "--port",
    String(port),
  ],
  {
    stdio: "inherit",
    env: {
      ...process.env,
      METRIK_DEMO_OFFLINE: live ? "0" : "1",
      METRIK_REQUIRE_AUTH: live ? "1" : "0",
      METRIK_DEMO_TOKEN: live ? token : "",
      AI_PROVIDER: "openai",
      OPENAI_MODEL: "gpt-5.4-mini",
      METRIK_READ_ONLY: "1",
      METRIK_OUTBOUND_AI: "disabled",
      OPENAI_API_KEY: live ? process.env.OPENAI_API_KEY : "",
      AI_GATEWAY_API_KEY: "",
    },
  },
);
const server = createServer(
  {
    key: fs.readFileSync(key),
    cert: fs.readFileSync(cert),
    minVersion: "TLSv1.2",
    requestTimeout: 30000,
  },
  (req, res) => {
    const auth = Buffer.from(req.headers.authorization ?? "");
    function fail(status, code) {
      res.writeHead(status, { "content-type": "application/json" });
      res.end(JSON.stringify({ mode: "unavailable", error: { code } }));
    }
    if (auth.length !== secret.length || !timingSafeEqual(auth, secret))
      return fail(401, "UNAUTHORIZED");
    if (!(
      (req.method === "GET" && /^\/api\/[a-zA-Z0-9_/-]+(?:\?[^#]*)?$/.test(req.url)) ||
      (req.method === "POST" && req.url === "/api/chat")
    ))
      return fail(403, "READ_ONLY");
    const call = request(
      {
        hostname: "127.0.0.1",
        port,
        method: req.method,
        path: req.url,
        headers: {
          ...(live ? { authorization: req.headers.authorization } : {}),
          "content-type": req.headers["content-type"] ?? "",
          accept: "*/*",
        },
      },
      (up) => {
        res.writeHead(up.statusCode, up.headers);
        up.pipe(res);
      },
    );
    call.on("error", () => (res.headersSent ? res.destroy() : fail(502, "BACKEND_UNAVAILABLE")));
    res.on("close", () => call.destroy());
    req.pipe(call);
  },
);
fs.unlinkSync(key);
server.maxConnections = 12;
server.on("error", () => {
  console.error("LAN bind failed");
  child.kill();
});
server.listen(port, host, () =>
  console.log("TLS demo at https://" + host + ":" + port + ". Pairing folder " + dir),
);
const cleanup = () => {
  server.close();
  for (const f of [cert, key, path.join(dir, "demo.token")]) fs.rmSync(f, { force: true });
  if (!fs.readdirSync(dir).length) fs.rmdirSync(dir);
};
child.on("exit", (code) => {
  cleanup();
  process.exitCode = code ?? 0;
});
for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, () => child.kill());
