# Lo Compro o No

Escáner nutricional de bolsillo para decidir si un producto de supermercado vale la pena comprarlo.

Escaneas el código de barras, eliges con qué frecuencia lo consumirías y la app devuelve un **puntaje de 1 a 100** junto a un veredicto claro: **Lo compro / Lo compro con matiz / No lo compro**.

---

## Stack

| Capa | Tecnología |
|---|---|
| App | Expo 54 + Expo Router 6 |
| UI | React Native + StyleSheet |
| Fuente | Inter (expo-google-fonts) |
| Iconos | @expo/vector-icons (Feather) |
| Data | Open Food Facts API (sin API key) |
| Storage | AsyncStorage (historial + plan) |
| Tipos | TypeScript estricto |

---

## Estructura del proyecto

```
artifacts/locompro/
├── app/
│   ├── _layout.tsx          # Root layout: fonts, providers, Stack config
│   ├── frequency.tsx        # Selector de frecuencia de consumo → análisis
│   ├── result.tsx           # Resultado completo del análisis
│   ├── upgrade.tsx          # Paywall cuando el usuario Free llega al límite
│   └── (tabs)/
│       ├── _layout.tsx      # Config del tab bar (Inicio / Escanear / Historial / Planes)
│       ├── index.tsx        # Home: CTA de escaneo, últimos 3 análisis, resumen de planes
│       ├── scanner.tsx      # Escáner de código de barras (expo-camera)
│       ├── history.tsx      # Historial completo con filtros y estadísticas
│       └── plans.tsx        # Comparativa Free vs Pro
├── components/
│   ├── ErrorBoundary.tsx    # Error boundary de React
│   ├── ErrorFallback.tsx    # UI de fallback cuando hay un error
│   ├── HistoryItem.tsx      # Fila compacta de historial (usada en Home)
│   ├── NutrientChip.tsx     # Chip/card para mostrar nivel de un nutriente
│   └── ScoreGauge.tsx       # Círculo de puntaje 1–100 con color semántico
├── constants/
│   ├── colors.ts            # Design tokens (paleta verde, colores de veredicto)
│   └── rules.ts             # Motor de puntuación: pesos, umbrales, categorías, CRITICAL_INGREDIENTS
├── context/
│   └── PlanContext.tsx      # Estado Free/Pro, uso mensual, nextResetDate, AsyncStorage
├── hooks/
│   └── useColors.ts         # Retorna los tokens de color según el esquema (light/dark)
├── services/
│   └── openFoodFacts.ts     # Fetching y normalización de la API de Open Food Facts
├── types/
│   └── index.ts             # Tipos centrales: ProductAnalysis, NormalizedProduct, Verdict, etc.
└── utils/
    ├── scoreColor.ts        # scoreToColor(score, colors) — lógica de color por puntaje
    ├── scoreProduct.ts      # Motor de puntuación: calcula score, verdict, summary, nutrients
    └── storage.ts           # AsyncStorage helpers: loadHistory / saveToHistory / removeFromHistory
```

---

## Flujo principal

```
Home
 └─ [Escanear producto]
     └─ Scanner (barcode scan)
         └─ /frequency?barcode=xxx
             └─ [Analizar]
                 ├─ fetchProduct (Open Food Facts)
                 ├─ scoreProduct (motor local)
                 ├─ saveToHistory (AsyncStorage)
                 ├─ recordUsage (PlanContext)
                 └─ /result
```

Si el usuario Free ya usó sus 3 análisis mensuales, el botón de escaneo y la pantalla de frecuencia redirigen a `/upgrade`.

---

## Motor de puntuación

El archivo central es `utils/scoreProduct.ts`, apoyado en las constantes de `constants/rules.ts`.

### Arquitectura

```
puntajeFinal = 100
  – nutritionScore  × 60%   (calorías, azúcares, sodio, grasa sat., proteínas)
  – ingredientScore × 40%   (nivel NOVA, ingredientes críticos detectados)
  × frecuencyModifier       (ocasional +8%, moderado ±0%, frecuente −12%)
  × categoryMultipliers     (bebidas, snacks, alcohol, carnes procesadas, etc.)
  – flatPenalty por categoría
  – deceptionPenalty (NOVA 4 + tabla "aceptable" → +12 pts de penalización)
```

### Veredictos

| Puntaje | Veredicto |
|---|---|
| ≥ 65 | Lo compro |
| 40 – 64 | Lo compro con matiz |
| < 40 | No lo compro |

### Categorías con overrides

Definidas en `constants/rules.ts → CATEGORY_OVERRIDES`:

| Clave | Descripción |
|---|---|
| `beverages` | Bebidas azucaradas (sugar ×1.6) |
| `diet_beverages` | Bebidas zero/light (NOVA ×1.5 + flat −8) |
| `snacks` | Snacks y golosinas |
| `alcohol` | Alcohol (flat −15) |
| `sugary_cereals` | Cereales azucarados (sugar ×1.5) |
| `processed_meats` | Carnes procesadas (sodio ×1.6 + flat −10) |
| `ultra_processed_health` | Ultra-procesados "fitness" (NOVA ×1.4 + flat −6) |

---

## Planes

| | Free | Pro |
|---|---|---|
| Análisis por mes | 3 | Ilimitados |
| Puntaje + veredicto | ✓ | ✓ |
| Resumen nutricional | ✓ | ✓ |
| Historial local | ✓ | ✓ |
| Recomendación personalizada | ✗ | ✓ |
| Frecuencia máxima recomendada | ✗ | ✓ |

El contador se resetea el 1° de cada mes. El estado se guarda en AsyncStorage.

> En la build actual, "Activar Pro" es un mock local (no hay payment gateway). La integración con RevenueCat o Stripe es el paso siguiente para producción.

---

## Cómo correr el proyecto

### Prerrequisitos

- Node 20+
- pnpm 9+
- Expo Go en el dispositivo (o emulador)

### Instalación

```bash
pnpm install
```

### Desarrollo web

```bash
pnpm --filter @workspace/locompro run dev
# Abre http://localhost:<PORT> en el navegador
```

### Desarrollo en dispositivo (Expo Go)

```bash
cd artifacts/locompro
npx expo start
# Escanea el QR con Expo Go
```

### Typecheck

```bash
pnpm --filter @workspace/locompro run typecheck
```

---

## Próximos pasos sugeridos

- [ ] Integrar RevenueCat o Stripe para pagos Pro reales
- [ ] Agregar modo oscuro (extender `constants/colors.ts` con paleta `dark`)
- [ ] Caché de productos escaneados para uso offline
- [ ] Filtro por fecha en el historial
- [ ] Compartir resultado como imagen
- [ ] Tests unitarios del motor de puntuación (`utils/scoreProduct.ts`)
- [ ] CI/CD con EAS Build para distribución en App Store / Play Store

---

## Fuente de datos

[Open Food Facts](https://world.openfoodfacts.org/) — base de datos abierta de productos alimenticios con más de 3 millones de productos. Sin API key requerida. Licencia ODbL.

La app funciona con un mock de datos cuando la API no está disponible (ej. en web por CORS).
