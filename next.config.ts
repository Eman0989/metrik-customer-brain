import type { NextConfig } from "next";

const config: NextConfig = {
  devIndicators: false,
  outputFileTracingRoot: process.cwd(),
  outputFileTracingIncludes: {
    "/api/chat": ["./metrik-brain/skills/*/SKILL.md"],
    "/api/**": [
      "./metrik-brain/manifest.json",
      "./metrik-brain/{relationships,indexes,evidence,sources,customers,intelligence}/**/*.json",
      "./demo/metrik-brain/manifest.json",
      "./demo/metrik-brain/{relationships,indexes,evidence,sources}/**/*.json",
    ],
  },
};

export default config;
