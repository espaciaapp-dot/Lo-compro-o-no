# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.

## Artifacts

### Lo Compro o No (`artifacts/locompro`)

A React Native / Expo mobile app that scans food product barcodes and gives nutritional analysis.

**Key features:**
- Barcode scanner (expo-camera) + manual code entry fallback
- Open Food Facts API with mock data fallback
- `scoreProduct()` engine: 60% nutrition + 40% ingredients/processing
- Consumption frequency selector (Ocasional / Moderado / Frecuente)
- Verdict system: Lo compro / Lo compro con matiz / No lo compro
- Nutrient level chips (calories, sugars, sodium, fat, protein, processing)
- Local history via AsyncStorage (last 50 analyses)
- Free plan (3/month) vs Pro plan (unlimited + personalized recommendations)
- 5 screens: Home, Scanner, Result, History, Plans

**Key files:**
- `constants/rules.ts` — all scoring thresholds and rules
- `lib/scoreProduct.ts` — analysis engine
- `lib/openFoodFacts.ts` — API client with mock fallback
- `lib/storage.ts` — AsyncStorage history helpers
- `context/PlanContext.tsx` — Free/Pro state management
- `types/index.ts` — shared TypeScript types

**Tech:**
- Expo SDK 54, Expo Router (file-based routing)
- AsyncStorage for local persistence (no backend)
- expo-camera for barcode scanning
