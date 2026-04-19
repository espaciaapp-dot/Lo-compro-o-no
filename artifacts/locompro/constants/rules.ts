// Scoring rules and thresholds for the product analysis engine
// Values are per 100g/100ml unless noted

import { NutrientLevel } from "@/types";

// ─── Calorie thresholds (kcal per 100g) ─────────────────────────────────────
export const CALORIE_THRESHOLDS = {
  low: 150,
  high: 400,
} as const;

// ─── Sugar thresholds (g per 100g) ──────────────────────────────────────────
export const SUGAR_THRESHOLDS = {
  low: 5,
  high: 15,
} as const;

// ─── Sodium thresholds (g per 100g) ─────────────────────────────────────────
export const SODIUM_THRESHOLDS = {
  low: 0.3,
  high: 0.6,
} as const;

// ─── Saturated fat thresholds (g per 100g) ──────────────────────────────────
export const SAT_FAT_THRESHOLDS = {
  low: 1.5,
  high: 5.0,
} as const;

// ─── Protein thresholds (g per 100g) — higher is better ─────────────────────
export const PROTEIN_THRESHOLDS = {
  low: 5,
  high: 15,
} as const;

// ─── Processing (NOVA group) thresholds ─────────────────────────────────────
// NOVA 1–2 = low, 3 = medium, 4 = high
export const NOVA_THRESHOLDS = {
  low: 2,
  high: 3,
} as const;

// ─── Score weights ───────────────────────────────────────────────────────────
// Nutritional table = 60%, ingredients = 40%
export const SCORE_WEIGHTS = {
  // Nutritional sub-weights (must sum to 60)
  calories: 12,
  sugars: 15,
  sodium: 13,
  satFat: 12,
  protein: 8, // inverted — higher protein is better

  // Ingredient/processing sub-weight (sums to 40)
  processing: 25,
  ingredientQuality: 15,
} as const;

// ─── Verdict thresholds ──────────────────────────────────────────────────────
export const VERDICT_THRESHOLDS = {
  buy: 65,      // score >= 65 → Lo compro
  caution: 40,  // score >= 40 → Lo compro con matiz
                // score <  40 → No lo compro
} as const;

// ─── Frequency modifiers ─────────────────────────────────────────────────────
// These adjust the score displayed (not stored) based on consumption frequency
export const FREQUENCY_MODIFIERS = {
  ocasional: 1.08,  // lenient — occasional use
  moderado: 1.0,    // neutral
  frecuente: 0.88,  // stricter — frequent consumption raises standards
} as const;

// ─── Critical ingredients (high-risk — lower score if appear early) ──────────
export const CRITICAL_INGREDIENTS = [
  "azúcar",
  "sugar",
  "jarabe de maíz",
  "high fructose corn syrup",
  "fructosa",
  "fructose",
  "aceite de palma",
  "palm oil",
  "aceite hidrogenado",
  "hydrogenated oil",
  "grasa trans",
  "trans fat",
  "colorante",
  "artificial color",
  "benzoato",
  "benzoate",
  "aspartamo",
  "aspartame",
  "sacarina",
  "saccharin",
  "glutamato",
  "monosodium glutamate",
  "msg",
  "nitrito",
  "nitrite",
  "nitrato",
  "nitrate",
  "carragenina",
  "carrageenan",
  "dióxido de titanio",
  "titanium dioxide",
] as const;

// ─── Product category overrides ──────────────────────────────────────────────
// Special logic for categories where standard rules don't apply well
export const CATEGORY_OVERRIDES: Record<
  string,
  {
    caloriePenalty: number;    // extra penalty added to score
    sugarMultiplier: number;   // amplify sugar penalty
    sodiumMultiplier: number;
    note: string;
  }
> = {
  beverages: {
    caloriePenalty: 5,
    sugarMultiplier: 1.5,
    sodiumMultiplier: 1.0,
    note: "Las bebidas azucaradas concentran calorías sin generar saciedad.",
  },
  snacks: {
    caloriePenalty: 5,
    sugarMultiplier: 1.2,
    sodiumMultiplier: 1.3,
    note: "Los snacks tienden a ser hipercalóricos con bajo valor nutricional.",
  },
  alcohol: {
    caloriePenalty: 15,
    sugarMultiplier: 1.2,
    sodiumMultiplier: 1.0,
    note: "El alcohol aporta calorías vacías y tiene impactos adicionales a la salud.",
  },
};

// Map Open Food Facts category tags to our override keys
export const CATEGORY_TAG_MAP: Record<string, keyof typeof CATEGORY_OVERRIDES> =
  {
    "en:beverages": "beverages",
    "en:sodas": "beverages",
    "en:juices-and-nectars": "beverages",
    "en:energy-drinks": "beverages",
    "en:alcoholic-beverages": "alcohol",
    "en:beers": "alcohol",
    "en:wines": "alcohol",
    "en:spirits": "alcohol",
    "en:snacks": "snacks",
    "en:salty-snacks": "snacks",
    "en:sweet-snacks": "snacks",
    "en:chips-and-crisps": "snacks",
  };

// ─── Level helper ─────────────────────────────────────────────────────────────
export function getLevel(
  value: number,
  low: number,
  high: number,
  invert = false
): NutrientLevel {
  if (invert) {
    // Higher value = better (e.g. protein)
    if (value >= high) return "bajo";   // low risk
    if (value >= low) return "medio";
    return "alto";                       // high risk
  }
  if (value <= low) return "bajo";
  if (value <= high) return "medio";
  return "alto";
}
