/**
 * rules.ts — constantes de puntuación del motor de análisis
 *
 * Arquitectura de bloques:
 *   puntajeFinal = 100
 *     – nutritionScore  × BLOCK_WEIGHTS.nutrition   (60%)
 *     – ingredientScore × BLOCK_WEIGHTS.ingredients (40%)
 *
 * Reglas especiales por categoría:
 *   Cada categoría puede tener:
 *   • sugarMultiplier  — amplifica la penalización de azúcares en el bloque nutricional
 *   • sodiumMultiplier — amplifica la penalización de sodio
 *   • novaMultiplier   — amplifica la penalización de NOVA en el bloque de ingredientes
 *                        (para categorías donde el procesamiento es especialmente dañino)
 *   • flatPenalty      — puntos que se restan al puntaje final (riesgo inherente de la categoría)
 *   • note             — texto que se agrega al resumen del análisis
 *
 * Regla "trampa nutricional":
 *   Productos con NOVA 4 cuya tabla nutricional parece aceptable (nutritionScore < 40)
 *   reciben una penalización adicional por "enmascaramiento de procesamiento".
 *   Ejemplo: bebidas zero/light, snacks "fit", cereales "sin azúcar".
 *
 * Todos los valores de nutrientes son por 100 g o 100 ml.
 */

import { NutrientLevel } from "@/types";

// ─── Bloques principales ──────────────────────────────────────────────────────

export const BLOCK_WEIGHTS = {
  nutrition:   0.60,   // 60% → tabla nutricional
  ingredients: 0.40,   // 40% → NOVA + ingredientes críticos
} as const;

// ─── Pesos dentro del bloque nutricional ─────────────────────────────────────

export const NUTRITION_WEIGHTS = {
  calories:     0.22,  // 22%
  sugars:       0.28,  // 28% — mayor impacto en enfermedades crónicas
  sodium:       0.24,  // 24%
  saturatedFat: 0.20,  // 20%
  protein:      0.06,  // bono inverso (más proteína = menos penalización)
  // Suma de penalizaciones: 0.94 | Con bono máx: 0.88
} as const;

// ─── Pesos dentro del bloque de ingredientes ─────────────────────────────────

export const INGREDIENT_WEIGHTS = {
  nova:        0.60,   // 60% → procesamiento NOVA
  ingredients: 0.40,   // 40% → ingredientes críticos detectados
} as const;

// ─── Umbrales de nutrientes ───────────────────────────────────────────────────

export const CALORIE_THRESHOLDS   = { low: 150,  high: 400  } as const; // kcal/100g
export const SUGAR_THRESHOLDS     = { low: 5,    high: 15   } as const; // g/100g
export const SODIUM_THRESHOLDS    = { low: 0.30, high: 0.60 } as const; // g/100g
export const SAT_FAT_THRESHOLDS   = { low: 1.5,  high: 5.0  } as const; // g/100g
export const PROTEIN_THRESHOLDS   = { low: 5,    high: 15   } as const; // g/100g (bono)

// NOVA 1 (sin procesar) → sin penalización; NOVA 4 → penalización máxima
export const NOVA_THRESHOLDS = { low: 1, high: 4 } as const;

// ─── Veredictos y frecuencias ─────────────────────────────────────────────────

export const VERDICT_THRESHOLDS = {
  buy:     65,   // ≥ 65 → Lo compro
  caution: 40,   // ≥ 40 → Lo compro con matiz  / < 40 → No lo compro
} as const;

export const FREQUENCY_MODIFIERS = {
  ocasional: 1.08,   // +8% — consumo esporádico
  moderado:  1.00,   // neutro
  frecuente: 0.88,   // −12% — consumo habitual exige más
} as const;

// ─── Trampa nutricional ───────────────────────────────────────────────────────
// Activada cuando un producto tiene NOVA 4 PERO su nutritionScore parece "aceptable"
// (indica que el procesamiento está enmascarado por una tabla nutricional engañosa)

export const DECEPTION_RULE = {
  /** nutritionScore por debajo de este umbral + NOVA 4 = sospecha de trampa */
  nutritionScoreThreshold: 40,
  /** Penalización adicional en puntos */
  penalty: 12,
} as const;

// ─── Ingredientes críticos ────────────────────────────────────────────────────

export const CRITICAL_INGREDIENTS = [
  // Azúcares añadidos
  "azúcar", "sugar", "jarabe de maíz", "high fructose corn syrup",
  "fructosa", "fructose", "sacarosa", "sucrose", "jarabe de glucosa",
  "glucose syrup", "dextrosa", "dextrose", "maltosa", "maltose",
  // Edulcorantes artificiales (trampa en productos "light")
  "aspartamo", "aspartame",
  "sacarina", "saccharin",
  "ciclamato", "cyclamate",
  "acesulfamo", "acesulfame",
  "sucralosa", "sucralose",
  "stevia", "steviol",
  // Grasas problemáticas
  "aceite de palma", "palm oil",
  "aceite hidrogenado", "hydrogenated oil",
  "grasa vegetal hidrogenada", "partially hydrogenated",
  "grasa trans", "trans fat",
  // Aditivos con riesgo documentado
  "colorante", "artificial color",
  "benzoato", "benzoate",
  "glutamato", "monosodium glutamate", "msg",
  "nitrito", "nitrite",
  "nitrato", "nitrate",
  "carragenina", "carrageenan",
  "dióxido de titanio", "titanium dioxide",
  "bha", "bht", "tbhq",
  // Espesantes y emulsionantes de riesgo
  "carboximetilcelulosa", "carboxymethylcellulose", "cmc",
  "polisorbato", "polysorbate",
] as const;

// ─── Sobreescrituras por categoría ────────────────────────────────────────────

export interface CategoryOverride {
  /** Puntos que se restan al puntaje final (riesgo inherente de la categoría) */
  flatPenalty: number;
  /** Multiplica la penalización de azúcares (valores > 1 = más severo) */
  sugarMultiplier: number;
  /** Multiplica la penalización de sodio */
  sodiumMultiplier: number;
  /**
   * Multiplica la penalización de NOVA dentro del bloque de ingredientes.
   * Útil para categorías donde el nivel de procesamiento es especialmente dañino
   * aunque la tabla nutricional no lo refleje.
   * Valor 1.0 = sin cambio; 1.5 = 50% más severo en procesamiento.
   */
  novaMultiplier: number;
  /** Nota informativa que se agrega al resumen del análisis */
  note: string;
}

export const CATEGORY_OVERRIDES: Record<string, CategoryOverride> = {

  // ── Bebidas azucaradas ─────────────────────────────────────────────────────
  // El líquido no genera saciedad; el azúcar se absorbe más rápido.
  beverages: {
    flatPenalty:      5,
    sugarMultiplier:  1.6,
    sodiumMultiplier: 1.0,
    novaMultiplier:   1.2,
    note: "Las bebidas azucaradas concentran calorías sin generar saciedad y elevan el índice glucémico rápidamente.",
  },

  // ── Bebidas "diet" / "zero" / "light" ─────────────────────────────────────
  // Sin azúcar aparente, pero con edulcorantes artificiales y NOVA elevado.
  diet_beverages: {
    flatPenalty:      8,
    sugarMultiplier:  1.0,   // no hay azúcar real, pero...
    sodiumMultiplier: 1.0,
    novaMultiplier:   1.5,   // el procesamiento se amplifica ×1.5
    note: "Las bebidas \"zero\" o \"light\" contienen edulcorantes artificiales cuyo impacto metabólico a largo plazo sigue siendo estudiado.",
  },

  // ── Snacks y golosinas ─────────────────────────────────────────────────────
  snacks: {
    flatPenalty:      5,
    sugarMultiplier:  1.2,
    sodiumMultiplier: 1.3,
    novaMultiplier:   1.2,
    note: "Los snacks tienden a ser hipercalóricos con bajo valor nutricional real.",
  },

  // ── Alcohol ───────────────────────────────────────────────────────────────
  // Penalización fija alta: etanol es un tóxico documentado.
  alcohol: {
    flatPenalty:      15,
    sugarMultiplier:  1.2,
    sodiumMultiplier: 1.0,
    novaMultiplier:   1.0,
    note: "El alcohol aporta calorías vacías y tiene efectos negativos documentados en múltiples órganos.",
  },

  // ── Cereales azucarados ───────────────────────────────────────────────────
  // Vitaminas añadidas enmascaran el alto contenido de azúcar y procesamiento.
  sugary_cereals: {
    flatPenalty:      8,
    sugarMultiplier:  1.5,   // el azúcar en cereales genera picos glucémicos altos
    sodiumMultiplier: 1.0,
    novaMultiplier:   1.3,   // altamente procesados aunque "parezcan" saludables
    note: "El aporte de vitaminas añadidas no compensa el azúcar y el procesamiento. Los cereales azucarados elevan el índice glucémico rápidamente.",
  },

  // ── Carnes procesadas ─────────────────────────────────────────────────────
  // Nitratos/nitritos, sodio muy elevado, clasificación NOVA 4 casi universal.
  processed_meats: {
    flatPenalty:      10,
    sugarMultiplier:  1.0,
    sodiumMultiplier: 1.6,   // sodio es el mayor problema en este grupo
    novaMultiplier:   1.4,   // el procesamiento en carnes conlleva riesgo cancerígeno
    note: "Las carnes procesadas contienen nitratos/nitritos y sodio elevado. La OMS las clasifica como probable carcinógeno del grupo 2A.",
  },

  // ── Ultra-procesados "saludables" ─────────────────────────────────────────
  // Productos NOVA 4 comercializados como fitness/saludables.
  // Bajo en cal/grasa pero con larga lista de aditivos.
  ultra_processed_health: {
    flatPenalty:      6,
    sugarMultiplier:  1.2,
    sodiumMultiplier: 1.1,
    novaMultiplier:   1.4,   // el procesamiento se amplifica — es el riesgo real
    note: "A pesar del marketing saludable, este producto es altamente procesado y contiene una larga lista de aditivos.",
  },

  // Salsas, aderezos y condimentos
  // Porciones pequeñas pero alto sodio, azúcares añadidos y aditivos frecuentes.
  condiments: {
    flatPenalty:      4,
    sugarMultiplier:  1.2,
    sodiumMultiplier: 1.5,   // sodio amplificado: ketchup, mayonesas, aderezos
    novaMultiplier:   1.2,
    note: "Los aderezos y salsas industriales suelen concentrar sodio y azúcares añadidos. Considerar la porción real utilizada.",
  },
};

// ─── Mapeo de etiquetas Open Food Facts → clave de CATEGORY_OVERRIDES ────────

export const CATEGORY_TAG_MAP: Record<string, keyof typeof CATEGORY_OVERRIDES> = {
  // Bebidas
  "en:beverages":                        "beverages",
  "en:sodas":                            "beverages",
  "en:juices-and-nectars":               "beverages",
  "en:energy-drinks":                    "beverages",
  "en:sweetened-beverages":              "beverages",
  "en:fruit-based-beverages":            "beverages",
  "en:iced-teas":                        "beverages",
  // Bebidas diet/zero/light
  "en:artificially-sweetened-beverages": "diet_beverages",
  "en:diet-sodas":                       "diet_beverages",
  "en:light-beverages":                  "diet_beverages",
  // Snacks
  "en:snacks":                           "snacks",
  "en:salty-snacks":                     "snacks",
  "en:sweet-snacks":                     "snacks",
  "en:chips-and-crisps":                 "snacks",
  "en:biscuits-and-cakes":               "snacks",
  "en:chocolates":                       "snacks",
  "en:candies":                          "snacks",
  // Alcohol
  "en:alcoholic-beverages":              "alcohol",
  "en:beers":                            "alcohol",
  "en:wines":                            "alcohol",
  "en:spirits":                          "alcohol",
  "en:ciders":                           "alcohol",
  // Cereales azucarados (solo los específicamente azucarados, no todos los cereales)
  "en:sweetened-cereals":                "sugary_cereals",
  "en:puffed-cereals":                   "sugary_cereals",
  "en:granolas":                         "sugary_cereals",
  "en:frosted-cereals":                  "sugary_cereals",
  "en:chocolate-cereals":                "sugary_cereals",
  // Carnes procesadas
  "en:processed-meats":                  "processed_meats",
  "en:sausages":                         "processed_meats",
  "en:deli-meats":                       "processed_meats",
  "en:hams":                             "processed_meats",
  "en:hot-dogs":                         "processed_meats",
  "en:canned-meats":                     "processed_meats",
  // Ultra-procesados "saludables"
  "en:meal-replacement":                 "ultra_processed_health",
  "en:protein-bars":                     "ultra_processed_health",
  "en:diet-foods":                       "ultra_processed_health",
  "en:sport-nutrition":                  "ultra_processed_health",
  // Salsas, aderezos y condimentos
  "en:condiments":                       "condiments",
  "en:sauces":                           "condiments",
  "en:dressings":                        "condiments",
  "en:ketchup":                          "condiments",
  "en:mayonnaises":                      "condiments",
  "en:mustards":                         "condiments",
  "en:barbecue-sauces":                  "condiments",
  "en:hot-sauces":                       "condiments",
  "en:vinegar-dressings":                "condiments",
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
