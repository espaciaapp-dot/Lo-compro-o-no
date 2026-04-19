/**
 * scoreProduct.ts — motor de puntuación nutricional de Lo Compro o No
 *
 * ┌─────────────────────────────────────────────────────────────────────┐
 * │  puntajeFinal = 100 – nutritionScore×0.60 – ingredientScore×0.40   │
 * │                                                                     │
 * │  nutritionScore  (0–100):                                           │
 * │    calorías    22 %  ─┐                                             │
 * │    azúcares    28 %   │  suma de penalizaciones lineales            │
 * │    sodio       24 %   │  normalizadas al rango 0–1                  │
 * │    grasas sat  20 %  ─┘                                             │
 * │    proteínas    6 %  → BONO inverso (reduce la penalización)        │
 * │                                                                     │
 * │  ingredientScore (0–100):                                           │
 * │    NOVA (procesamiento)  60 %                                       │
 * │    ingredientes críticos 40 %                                       │
 * │                                                                     │
 * │  Ajustes posteriores:                                               │
 * │    • Sobreescrituras de categoría (bebidas / snacks / alcohol)      │
 * │    • Penalización de confianza si los datos son parciales (≤8 pts)  │
 * │    • Modificador de frecuencia (Ocasional +8% / Frecuente −12%)     │
 * └─────────────────────────────────────────────────────────────────────┘
 *
 * No importa nada de React — es una función pura de TypeScript.
 */

import {
  ConsumptionFrequency,
  NormalizedProduct,
  NutrientProfile,
  ProductAnalysis,
  Verdict,
} from "@/types";
import {
  BLOCK_WEIGHTS,
  CALORIE_THRESHOLDS,
  CATEGORY_OVERRIDES,
  CATEGORY_TAG_MAP,
  CRITICAL_INGREDIENTS,
  FREQUENCY_MODIFIERS,
  INGREDIENT_WEIGHTS,
  NOVA_THRESHOLDS,
  NUTRITION_WEIGHTS,
  PROTEIN_THRESHOLDS,
  SAT_FAT_THRESHOLDS,
  SODIUM_THRESHOLDS,
  SUGAR_THRESHOLDS,
  VERDICT_THRESHOLDS,
  getLevel,
} from "@/constants/rules";

// ─── Utilidades puras ─────────────────────────────────────────────────────────

/**
 * Penalización lineal ∈ [0, 1]:
 *   value ≤ low  → 0  (sin penalización)
 *   value ≥ high → 1  (penalización máxima)
 *   intermedio   → proporcional
 */
function linearPenalty(value: number, low: number, high: number): number {
  if (value <= low)  return 0;
  if (value >= high) return 1;
  return (value - low) / (high - low);
}

/** Redondea y acota al rango [0, 100] */
function clamp100(val: number): number {
  return Math.max(0, Math.min(100, Math.round(val)));
}

/** Encuentra la sobreescritura de categoría aplicable, o null */
function getOverride(
  tags: string[]
): (typeof CATEGORY_OVERRIDES)[string] | null {
  for (const tag of tags) {
    const key = CATEGORY_TAG_MAP[tag];
    if (key) return CATEGORY_OVERRIDES[key];
  }
  return null;
}

// ─── Bloque 1: Puntaje nutricional (0–100) ────────────────────────────────────

/**
 * Calcula cuán "mala" es la tabla nutricional del producto.
 * 0 = perfecto, 100 = lo peor posible.
 *
 * Los multiplicadores de categoría se aplican a azúcares y sodio
 * antes de calcular sus penalizaciones individuales.
 */
function computeNutritionScore(
  product: NormalizedProduct,
  sugarMultiplier: number,
  sodiumMultiplier: number
): number {
  const n = product.nutrients;
  const W = NUTRITION_WEIGHTS;

  // Penalizaciones individuales (0–1)
  const calP = linearPenalty(n.calories,               CALORIE_THRESHOLDS.low,  CALORIE_THRESHOLDS.high);
  const sugP = linearPenalty(n.sugars  * sugarMultiplier, SUGAR_THRESHOLDS.low,  SUGAR_THRESHOLDS.high);
  const sodP = linearPenalty(n.sodium  * sodiumMultiplier, SODIUM_THRESHOLDS.low, SODIUM_THRESHOLDS.high);
  const fatP = linearPenalty(n.saturatedFat,            SAT_FAT_THRESHOLDS.low,  SAT_FAT_THRESHOLDS.high);

  // Proteínas: bono directo — más proteínas = más reducción en la penalización.
  // linearPenalty(proteins, 5, 15): 0 cuando no hay proteínas (sin bono),
  // 1 cuando hay ≥15 g/100g (bono máximo). La inversa era un bug: daba
  // bono máximo cuando las proteínas eran 0.
  const proBonus = linearPenalty(n.proteins, PROTEIN_THRESHOLDS.low, PROTEIN_THRESHOLDS.high) * W.protein;

  // Suma ponderada cruda (rango teórico: −proBonus_max … 0.94)
  const rawPenalty =
    calP * W.calories +
    sugP * W.sugars   +
    sodP * W.sodium   +
    fatP * W.saturatedFat -
    proBonus;

  // Normalizar: dividir por el máximo posible sin bono de proteínas
  const MAX_NUTRITION_PENALTY = W.calories + W.sugars + W.sodium + W.saturatedFat; // 0.94

  return clamp100((rawPenalty / MAX_NUTRITION_PENALTY) * 100);
}

// ─── Bloque 2: Puntaje de ingredientes (0–100) ────────────────────────────────

/**
 * Analiza el texto de ingredientes y detecta los críticos.
 * La posición en la lista importa: más adelante en la lista = menos penalización
 * (los ingredientes se ordenan de mayor a menor peso en el producto).
 *
 * Retorna 0–100 donde 100 = lista completamente limpia.
 */
function computeIngredientTextScore(text: string | undefined): number {
  if (!text || text.trim().length === 0) return 50; // neutral si se desconoce

  const lower = text.toLowerCase();
  const parts  = lower.split(",").map((s) => s.trim());

  let totalPenalty = 0;

  for (const ingredient of CRITICAL_INGREDIENTS) {
    const idx = parts.findIndex((part) => part.includes(ingredient));
    if (idx === -1) continue;

    // Posición 0 (primer ingrediente) → factor 1.5× (peor caso)
    // Posiciones 1–2                  → factor 1.2×
    // Resto                           → factor 0.8×
    const positionFactor = idx === 0 ? 1.5 : idx <= 2 ? 1.2 : 0.8;
    totalPenalty += 12 * positionFactor;
  }

  return clamp100(100 - totalPenalty);
}

/**
 * Calcula cuán "malos" son los ingredientes + nivel de procesamiento.
 * 0 = procesamiento mínimo + ingredientes limpios, 100 = ultra-procesado.
 */
function computeIngredientScore(
  novaGroup: number,
  ingredientsText: string | undefined
): number {
  const W = INGREDIENT_WEIGHTS;

  // NOVA: penalización lineal entre los umbrales configurados
  const novaP = linearPenalty(novaGroup, NOVA_THRESHOLDS.low, NOVA_THRESHOLDS.high);

  // Calidad del texto de ingredientes → invertir (mayor score = menor penalización)
  const ingQuality = computeIngredientTextScore(ingredientsText);
  const ingP = (100 - ingQuality) / 100;

  return clamp100((novaP * W.nova + ingP * W.ingredients) * 100);
}

// ─── Constructores de texto ───────────────────────────────────────────────────

function buildSummary(
  score: number,
  profile: NutrientProfile,
  override: (typeof CATEGORY_OVERRIDES)[string] | null,
  isPartialData: boolean
): string {
  const issues: string[] = [];
  if (profile.sugars    === "alto") issues.push("alto contenido de azúcares");
  if (profile.sodium    === "alto") issues.push("alto sodio");
  if (profile.fat       === "alto") issues.push("grasas saturadas elevadas");
  if (profile.calories  === "alto") issues.push("alto valor calórico");
  if (profile.processing === "alto") issues.push("alto nivel de procesamiento");

  const positives: string[] = [];
  if (profile.protein  === "bajo") positives.push("buena fuente de proteínas");
  if (profile.sugars   === "bajo") positives.push("bajo en azúcares");
  if (profile.sodium   === "bajo") positives.push("bajo en sodio");

  let text: string;
  if (score >= VERDICT_THRESHOLDS.buy) {
    text = issues.length > 0
      ? `Producto aceptable. Presenta ${issues.join(" y ")}.`
      : "Producto con buena calidad nutricional.";
  } else if (score >= VERDICT_THRESHOLDS.caution) {
    text = issues.length > 0
      ? `Consume con moderación. Tiene ${issues.join(" y ")}.`
      : "Puede consumirse ocasionalmente dentro de una dieta equilibrada.";
  } else {
    text = issues.length > 0
      ? `No recomendado. Presenta ${issues.join(", ")}.`
      : "Su composición no es favorable para el consumo regular.";
  }

  if (override?.note)       text += ` ${override.note}`;
  if (positives.length > 0) text += ` Destaca su ${positives.join(" y ")}.`;
  if (isPartialData)        text += " (Datos nutricionales incompletos — análisis estimado.)";

  return text;
}

function buildProRecommendation(
  score: number,
  frequency: ConsumptionFrequency
): string {
  const freqMap: Record<ConsumptionFrequency, string> = {
    ocasional: "de forma ocasional (1–2 veces por semana)",
    moderado:  "máximo 3 veces por semana",
    frecuente: "no más de 1 vez por semana",
  };

  if (score >= VERDICT_THRESHOLDS.buy) {
    return `Puede incluirse ${freqMap[frequency]} sin inconvenientes dentro de una dieta balanceada.`;
  }
  if (score >= VERDICT_THRESHOLDS.caution) {
    const limit = frequency === "frecuente"
      ? "una vez por semana como máximo"
      : "de forma ocasional";
    return `Si lo consumís con frecuencia, reducí la porción y combinalo con alimentos frescos. Recomendado ${limit}.`;
  }
  return `Dado su perfil nutricional, se recomienda reemplazarlo por alternativas menos procesadas. Si lo consumís, limitarlo a ${freqMap.ocasional} y en porciones pequeñas.`;
}

// ─── Desglose intermedio (útil para depuración y tests) ──────────────────────

export interface ScoreBreakdown {
  nutritionScore: number;    // 0–100, bloque nutricional
  ingredientScore: number;   // 0–100, bloque ingredientes
  baseScore: number;         // 100 – 0.60×N – 0.40×I
  categoryPenalty: number;   // penalización plana por categoría
  confidencePenalty: number; // penalización por datos incompletos
  frequencyModifier: number; // multiplicador de frecuencia
  finalScore: number;        // puntaje final (1–100)
}

// ─── Exportación principal ────────────────────────────────────────────────────

/**
 * Analiza un NormalizedProduct y devuelve un ProductAnalysis completo.
 *
 * Función pura: no importa React, no tiene efectos secundarios,
 * no accede a AsyncStorage ni a ninguna API.
 *
 * @param product   Producto normalizado proveniente del servicio OFF
 * @param frequency Con qué frecuencia lo consumirá el usuario
 * @param isPro     Si el usuario tiene plan Pro (incluye recomendación extendida)
 */
export function scoreProduct(
  product: NormalizedProduct,
  frequency: ConsumptionFrequency,
  isPro: boolean
): ProductAnalysis {
  const { breakdown, nutrientProfile } = _computeInternal(product, frequency);

  const override = getOverride(product.categoriesTags);
  const isPartialData =
    product.dataQuality.completeness < 0.6 &&
    product.dataQuality.source !== "mock";

  const verdict: Verdict =
    breakdown.finalScore >= VERDICT_THRESHOLDS.buy      ? "lo_compro"
    : breakdown.finalScore >= VERDICT_THRESHOLDS.caution ? "lo_compro_con_matiz"
    : "no_lo_compro";

  return {
    barcode:            product.barcode,
    productName:        product.name,
    imageUrl:           product.imageUrl,
    score:              breakdown.finalScore,
    verdict,
    summary:            buildSummary(breakdown.finalScore, nutrientProfile, override, isPartialData),
    proRecommendation:  isPro ? buildProRecommendation(breakdown.finalScore, frequency) : undefined,
    nutrients:          nutrientProfile,
    frequency,
    analyzedAt:         new Date().toISOString(),
    dataQuality:        product.dataQuality,
  };
}

/**
 * Versión extendida que expone el desglose por bloques.
 * Útil para tests, depuración y futura pantalla de detalle avanzado.
 */
export function scoreProductWithBreakdown(
  product: NormalizedProduct,
  frequency: ConsumptionFrequency,
  isPro: boolean
): { analysis: ProductAnalysis; breakdown: ScoreBreakdown } {
  const analysis = scoreProduct(product, frequency, isPro);
  const { breakdown } = _computeInternal(product, frequency);
  return { analysis, breakdown };
}

// ─── Cálculo interno compartido ───────────────────────────────────────────────

function _computeInternal(
  product: NormalizedProduct,
  frequency: ConsumptionFrequency
): { breakdown: ScoreBreakdown; nutrientProfile: NutrientProfile } {
  const override = getOverride(product.categoriesTags);
  const sugarMult  = override?.sugarMultiplier  ?? 1.0;
  const sodiumMult = override?.sodiumMultiplier ?? 1.0;

  // ── Bloque 1: tabla nutricional (60%) ──────────────────────────────────────
  const nutritionScore = computeNutritionScore(product, sugarMult, sodiumMult);

  // ── Bloque 2: ingredientes + NOVA (40%) ────────────────────────────────────
  const ingredientScore = computeIngredientScore(
    product.novaGroup,
    product.ingredientsText
  );

  // ── Puntaje base: 60/40 exacto ─────────────────────────────────────────────
  const baseScore = clamp100(
    100 -
    nutritionScore  * BLOCK_WEIGHTS.nutrition -
    ingredientScore * BLOCK_WEIGHTS.ingredients
  );

  // ── Penalización de categoría (plana, en puntos) ───────────────────────────
  const categoryPenalty = override?.flatPenalty ?? 0;

  // ── Penalización de confianza (datos muy incompletos) ─────────────────────
  const { completeness, source } = product.dataQuality;
  const confidencePenalty =
    completeness < 0.6 && source !== "mock"
      ? Math.round((0.6 - completeness) * 20)   // máx 12 pts
      : 0;

  // ── Modificador de frecuencia ──────────────────────────────────────────────
  const frequencyModifier = FREQUENCY_MODIFIERS[frequency];
  const finalScore = clamp100(
    (baseScore - categoryPenalty - confidencePenalty) * frequencyModifier
  );

  // ── Perfil de nutrientes para los chips de la UI ───────────────────────────
  const n = product.nutrients;
  const nutrientProfile: NutrientProfile = {
    calories:   getLevel(n.calories,      CALORIE_THRESHOLDS.low,  CALORIE_THRESHOLDS.high),
    sugars:     getLevel(n.sugars,        SUGAR_THRESHOLDS.low,    SUGAR_THRESHOLDS.high),
    sodium:     getLevel(n.sodium,        SODIUM_THRESHOLDS.low,   SODIUM_THRESHOLDS.high),
    fat:        getLevel(n.saturatedFat,  SAT_FAT_THRESHOLDS.low,  SAT_FAT_THRESHOLDS.high),
    protein:    getLevel(n.proteins,      PROTEIN_THRESHOLDS.low,  PROTEIN_THRESHOLDS.high, true),
    processing: getLevel(product.novaGroup, NOVA_THRESHOLDS.low,   NOVA_THRESHOLDS.high),
  };

  const breakdown: ScoreBreakdown = {
    nutritionScore,
    ingredientScore,
    baseScore,
    categoryPenalty,
    confidencePenalty,
    frequencyModifier,
    finalScore,
  };

  return { breakdown, nutrientProfile };
}
