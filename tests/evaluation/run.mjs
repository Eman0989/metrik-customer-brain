import { createJiti } from "jiti";
import path from "node:path";
await createJiti(import.meta.url, { alias: { "@": path.resolve("src") } }).import(
  process.argv.includes("--audit")
    ? "./reliability/audit.ts"
    : process.argv.includes("--report")
      ? "./report.ts"
      : "./runner.ts",
);
