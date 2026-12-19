# METRIK

Part 1 provides a Next.js App Router shell and tooling for a Customer Brain and employee-led GTM intelligence platform.

## Local setup

Use Node.js 24 and npm. From the METRIK directory run `npm ci`, then `npm run dev`. Open http://localhost:3000. The placeholder page and tests require no credentials.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start local development |
| `npm run typecheck` | Generate route types and check strict TypeScript |
| `npm run lint` | Run ESLint |
| `npm run test` | Run Vitest once |
| `npm run build` | Build for production |
| `npm run start` | Serve the production build |

## Environment

When credentials are needed, copy `.env.example` to `.env.local`. Keep OPENAI_API_KEY, AI_GATEWAY_API_KEY and SUPABASE_SERVICE_ROLE_KEY on the server. Only NEXT_PUBLIC_SUPABASE_URL is intended for browser use. Never commit local credentials.

## Layout

- `src/app` holds routes, layouts and future API handlers. `src/components` holds reusable UI.
- `src/lib` contains the module boundaries described in [Architecture](docs/architecture.md).
- `src/types` holds shared contracts and `src/config` holds configuration. Imports beginning with `@/` resolve to `src/`.
- `data` reserves raw, processed and synthetic inputs. Local data files are ignored by Git.
- `tests` separates unit tests, integration tests and fixtures.
- `docs` records architectural decisions.

Use this directory as the project root for any future Vercel setup.
