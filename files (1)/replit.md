# INTENTX Protocol Console

An interactive protocol control center that demonstrates cross-chain intent execution through auctions, verification, settlement, and failure simulation.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `artifacts/intentx/src/App.tsx` — single-page operator console, demo state machine, solver auction, intent studio, scenario simulation, and observability UI.
- `artifacts/intentx/src/index.css` — dark protocol-console theme, motion primitives, responsive layout, and visual tokens.
- `attached_assets/Pasted-You-are-a-world-class-product-designer-motion-designer-_1787911934701.txt` — original INTENTX product brief.

## Architecture decisions

- The first release is frontend-only with deterministic local simulation so the stage demo is usable without external services.
- The main surface is a single operator console instead of a marketing landing page, keeping the intent → auction → verify → settle narrative in one place.
- Intent launching, auction progression, attack scenarios, pipeline state, and observability events are modeled as visible local state transitions.

## Product

- Monitor live protocol health, settlement metrics, liquidity, and active solvers.
- Compose and launch a cross-chain intent from the intent studio.
- Watch live solver bids, compare decision scores, and inspect the selected winner.
- Follow execution pipeline and verification state through to settlement.
- Trigger solver faults, proof replay, and RPC degradation scenarios to demonstrate protocol resilience.
- Inspect event timeline, solver economy, and protocol architecture.

## User preferences

No additional preferences recorded.

## Gotchas

- The app is intentionally dark-only and uses local simulation data; no API or database is required for the current demo.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
