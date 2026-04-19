/**
 * rules.ts — constantes de puntuación del motor de análisis
 *
 * Arquitectura de bloques:
 *   puntajeFinal = 100
 *     – nutritionScore  × BLOCK_WEIGHTS.nutrition   (60%)
 *     – ingredientScore × BLOCK_WEIGHTS.ingredients (40%)
 *
 * nutritionScore y ingredientScore son valores normalizados 0–100.
 * Todos los valores de nutrientes son por 100 g o 100 ml.
 */

import { NutrientLevel } from "@/types";

// ─── Bloques principales ──────────────────────────────────────────────────────

export const BLOCK_WEIGHTS = {
  nutrition:   0.60,  // 60% → tabla nutricional
  ingredients: 0.40,  // 40% → NOVA + ingredientes críticos
} as const;

// ─── Pesos dentro del bloque nutricional ─────────────────────────────────────
// Penalizaciones: suma = 1.00 (antes de restar el bono de proteínas)
// proteína actúa como bono inverso: más proteína = menos penalización

export const NUTRITION_WEIGHTS = {
  calories:     0.22,  // 22 % del bloque nutricional
  sugars:       0.28,  // 28 % — mayor peso porque impacta más en enfermedades crónicas
  sodium:       0.24,  // 24 %
  saturatedFat: 0.20,  // 20 %
  protein:      0.06,  // bono máx 6 % (inverted: alta proteína REDUCE la penalización)
  // Suma de penalizaciones: 0.22+0.28+0.24+0.20 = 0.94
  // Con bono máx de proteína: 0.94 – 0.06 = 0.88 (mínimo real)
} as const;

// ─── Pesos dentro del bloque de ingredientes ─────────────────────────────────

export const INGREDIENT_WEIGHTS = {
  nova:        0.60,  // 60 % del bloque ingredientes → procesamiento NOVA
  ingredients: 0.40,  // 40 % → detección de ingredientes críticos
} as const;

// ─── Umbrales de nutrientes (por 100 g / 100 ml) ─────────────────────────────

export const CALORIE_THRESHOLDS = {
  low:  150,   // kcal: por debajo = sin penalización
  high: 400,   // kcal: por encima = penalización máxima
} as const;

export const SUGAR_THRESHOLDS = {
  low:  5,     // g
  high: 15,    // g
} as const;

export const SODIUM_THRESHOLDS = {
  low:  0.30,  // g
  high: 0.60,  // g
} as const;

export const SAT_FAT_THRESHOLDS = {
  low:  1.5,   // g
  high: 5.0,   // g
} as const;

export const PROTEIN_THRESHOLDS = {
  low:  5,     // g — por encima empieza a dar bono
  high: 15,    // g — bono máximo
} as const;

// ─── Umbrales NOVA (grupos 1–4) ───────────────────────────────────────────────
// NOVA 1 (sin procesar) → 0 de penalización
// NOVA 4 (ultra-procesado) → penalización máxima

export const NOVA_THRESHOLDS = {
  low:  1,     // grupo ≤ 1 → sin penalización
  high: 4,     // grupo ≥ 4 → penalización máxima
} as const;

// ─── Modificadores de veredicto ───────────────────────────────────────────────

export const VERDICT_THRESHOLDS = {
  buy:     65,   // puntaje ≥ 65 → Lo compro
  caution: 40,   // puntaje ≥ 40 → Lo compro con matiz
                 // puntaje <  40 → No lo compro
} as const;

// ─── Modificadores de frecuencia ─────────────────────────────────────────────
// Se aplican al puntaje base: frecuente es más exigente, ocasional más permisivo.

export const FREQUENCY_MODIFIERS = {
  ocasional: 1.08,  // +8 % de margen — consumo esporádico
  moderado:  1.00,  // neutro
  frecuente: 0.88,  // −12 % de margen — consumo habitual eleva el estándar
} as const;

// ─── Ingredientes críticos ────────────────────────────────────────────────────
// Penalizan el bloque de ingredientes según posición en la lista (peso)

export const CRITICAL_INGREDIENTS = [
  // Azúcares añadidos
  "azúcar", "sugar", "jarabe de maíz", "high fructose corn syrup",
  "fructosa", "fructose", "sacarosa", "sucrose", "jarabe de glucosa",
  "glucose syrup", "dextrosa", "dextrose",
  // Grasas problemáticas
  "aceite de palma", "palm oil", "aceite hidrogenado", "hydrogenated oil",
  "grasa vegetal hidrogenada", "partially hydrogenated", "grasa trans", "trans fat",
  // Aditivos con riesgo documentado
  "colorante", "artificial color", "benzoato", "benzoate",
  "aspartamo", "aspartame", "sacarina", "saccharin",
  "glutamato", "monosodium glutamate", "msg",
  "nitrito", "nitrite", "nitrato", "nitrate",
  "carragenina", "carrageenan",
  "dióxido de titanio", "titanium dioxide",
  "bha", "bht", "tbhq",
] as const;

// ─── Sobreescrituras por categoría ────────────────────────────────────────────
// Para categorías donde las reglas estándar subestiman el riesgo real

export const CATEGORY_OVERRIDES: Record<
  string,
  {
    /** Penalización plana adicional (puntos) que se sustrae al puntaje final */
    flatPenalty: number;
    /** Multiplica la penalización de azúcares dentro del bloque nutricional */
    sugarMultiplier: number;
    /** Multiplica la penalización de sodio */
    sodiumMultiplier: number;
    /** Nota informativa que se agrega al resumen */
    note: string;
  }
> = {
  beverages: {
    flatPenalty:      5,
    sugarMultiplier:  1.5,
    sodiumMultiplier: 1.0,
    note: "Las bebidas azucaradas concentran calorías sin generar saciedad.",
  },
  snacks: {
    flatPenalty:      5,
    sugarMultiplier:  1.2,
    sodiumMultiplier: 1.3,
    note: "Los snacks tienden a ser hipercalóricos con bajo valor nutricional.",
  },
  alcohol: {
    flatPenalty:      15,
    sugarMultiplier:  1.2,
    sodiumMultiplier: 1.0,
    note: "El alcohol aporta calorías vacías y tiene impactos adicionales en la salud.",
  },
};

// Mapeo de etiquetas Open Food Facts → clave de CATEGORY_OVERRIDES

export const CATEGORY_TAG_MAP: Record<string, keyof typeof CATEGORY_OVERRIDES> = {
  "en:beverages":           "beverages",
  "en:sodas":               "beverages",
  "en:juices-and-nectars":  "beverages",
  "en:energy-drinks":       "beverages",
  "en:sweetened-beverages": "beverages",
  "en:alcoholic-beverages": "alcohol",
  "en:beers":               "alcohol",
  "en:wines":               "alcohol",
  "en:spirits":             "alcohol",
  "en:snacks":              "snacks",
  "en:salty-snacks":        "snacks",
  "en:sweet-snacks":        "snacks",
  "en:chips-and-crisps":    "snacks",
  "en:biscuits-and-cakes":  "snacks",
};

// ─── Helper: nivel de nutriente ───────────────────────────────────────────────

/**
 * Clasifica un valor numérico en "bajo" / "medio" / "alto".
 * Si `invert = true` (p. ej. proteínas), más alto = mejor → "bajo" riesgo.
 */
export function getLevel(
  value: number,
  low: number,
  high: number,
  invert = false
): NutrientLevel {
  if (invert) {
    if (value >= high) return "bajo";
    if (value >= low)  return "medio";
    return "alto";
  }
  if (value <= low)  return "bajo";
  if (value <= high) return "medio";
  return "alto";
}
