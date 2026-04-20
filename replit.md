# Workspace

## Reglas del proyecto Lo Compro o No

Estas reglas aplican a todos los cambios futuros en `artifacts/locompro`:

1. **No cambiar la estructura del proyecto sin avisar** — cualquier reorganización de carpetas o archivos requiere confirmación explícita del usuario primero.
2. **No convertir la app en web app** — el target principal es iOS/Android via Expo Go. El soporte web es secundario y no debe dictar decisiones de arquitectura.
3. **No reemplazar Expo por otra herramienta** — Expo SDK + Expo Router son el stack elegido. No migrar a bare React Native, Next.js ni ningún otro framework.
4. **No mezclar lógica de análisis con componentes visuales** — la lógica de puntuación vive en `utils/scoreProduct.ts` y `constants/rules.ts`. Los componentes solo consumen resultados, no calculan nada.
5. **No agregar librerías innecesarias** — antes de añadir cualquier dependencia, verificar si se puede resolver con lo que ya existe en el proyecto.
6. **Priorizar compatibilidad con Expo Go** — evitar módulos nativos que requieran prebuild o EAS. Preferir APIs de Expo sobre bare native.
7. **Cada cambio debe mantener funcionando el flujo principal** — el flujo Home → Scanner → Frequency → Result debe funcionar correctamente después de cualquier modificación.

---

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
- `utils/scoreProduct.ts` — analysis engine
- `lib/openFoodFacts.ts` — API client with mock fallback
- `lib/storage.ts` — AsyncStorage history helpers
- `context/PlanContext.tsx` — Free/Pro state management
- `types/index.ts` — shared TypeScript types

**Tech:**
- Expo SDK 54, Expo Router (file-based routing)
- AsyncStorage for local persistence (no backend)
- expo-camera for barcode scanning

**Known patch:**
- `@expo/metro@54.2.0` is patched via `patches/@expo__metro@54.2.0.patch` to add missing exports for nested paths (e.g. `./metro/lib/formatBundlingError`). Node.js v24 strict exports enforcement does not allow the `"./*"` glob to match multi-level paths like `"./metro/lib/..."`. The patch adds explicit entries. This is registered in the workspace root `package.json` under `pnpm.patchedDependencies`.
