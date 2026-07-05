# JobFit

An AI-powered job fit analyser that gives users a brutally honest 0–100 fit score, a tailored CV, named coding drills, and a week-by-week prep roadmap — styled like an editorial career intelligence report.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080)
- `pnpm --filter @workspace/jobfit run dev` — run the frontend (port 24464)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string (auto-provisioned)
- Required secret: `ANTHROPIC_API_KEY` — user's own Anthropic API key

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React + Vite + Tailwind CSS (Playfair Display serif + Inter sans editorial typography)
- API: Express 5
- DB: PostgreSQL + Drizzle ORM (`analysesTable`)
- AI: Anthropic claude-sonnet-4-6 via `@workspace/integrations-anthropic-ai`
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `artifacts/jobfit/` — React frontend (editorial UI)
- `artifacts/api-server/src/routes/analyses/` — job fit analysis routes + AI integration
- `lib/db/src/schema/analyses.ts` — DB schema for analyses
- `lib/api-spec/openapi.yaml` — OpenAPI contract (source of truth)
- `lib/integrations-anthropic-ai/src/client.ts` — Anthropic client (uses `ANTHROPIC_API_KEY`)

## Architecture decisions

- AI analysis runs synchronously in `POST /analyses` — Claude generates structured JSON with score, strengths, gaps, tailored CV bullets, named drills, and weekly plan in one call
- CV input is text-only (frontend accepts .txt upload or paste); PDF/DOCX parsing requires a server-side library not yet included
- Analysis ID uses `randomUUID()` (text primary key, not serial integer)
- No auth — analyses are stored globally; all analyses visible in /analyses

## Product

- **Landing page** (`/`): Editorial hero, sample verdict card, feature breakdown, "How it works" steps, dark CTA
- **Input wizard** (`/analyse`): Step 1 — CV text upload/paste + optional LinkedIn URL; Step 2 — paste full JD or enter company + role
- **Report page** (`/report/:id`): Full career report with fit score, verdict, strengths/gaps grid, tailored CV bullets, named drills, weekly prep plan, company intel
- **My Analyses** (`/analyses`): List of all past analyses with save/unsave

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- CV text must be ≥ 50 characters; PDF/DOCX files show a toast asking users to paste text instead
- AI response is expected as raw JSON — markdown code fences are stripped if present
- The Anthropic client reads `ANTHROPIC_API_KEY` (not the Replit AI integration env vars)
- After any OpenAPI spec change, run codegen before touching routes or frontend

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
