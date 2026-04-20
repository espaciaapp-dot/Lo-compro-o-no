/**
 * scoreProduct.ts — motor de puntuación nutricional de Lo Compro o No
 *
 * ┌──────────────────────────────────────────────────────────────────────────┐
 * │  puntajeFinal = 100 – nutritionScore×0.60 – ingredientScore×0.40        │
 * │                                                                          │
 * │  nutritionScore  (0–100):                                                │
 * │    calorías    22 %  ─┐                                                  │
 * │    azúcares    28 %   │  penalizaciones lineales normalizadas            │
 * │    sodio       24 %   │  (multiplicadores de categoría aplicados antes)  │
 * │    grasas sat  20 %  ─┘                                                  │
 * │    proteínas    6 %  → BONO (más proteínas = menos penalización)         │
 * │                                                                          │
 * │  ingredientScore (0–100):                                                │
 * │    NOVA (procesamiento)  60 %  ← amplificado por novaMultiplier          │
 * │    ingredientes críticos 40 %                                            │
 * │                                                                          │
 * │  Ajustes posteriores:                                                    │
 * │    • Penalización plana de categoría                                     │
 * │    • Trampa nutricional: NOVA 4 + tabla nutricional aparentemente buena  │
 * │    • Penalización de confianza si los datos son parciales (≤12 pts)      │
 * │    • Modificador de frecuencia (Ocasional +8% / Frecuente −12%)          │
 * └──────────────────────────────────────────────────────────────────────────┘
 *
 * Función pura — sin React, sin AsyncStorage, sin efectos secundarios.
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
  CategoryOverride,
  CRITICAL_INGREDIENTS,
  DECEPTION_RULE,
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
 *   value ≤ low  → 0   (sin penalización)
 *   value ≥ high → 1   (máxima)
 *   intermedio   → proporcional
 */
function linearPenalty(value: number, low: number, high: number): number {
  if (value <= low)  return 0;
  if (value >= high) return 1;
  return (value - low) / (high - low);
}

/** Redondea y acota a [0, 100] */
function clamp100(val: number): number {
  return Math.max(0, Math.min(100, Math.round(val)));
}

/** Devuelve la primera sobreescritura de categoría que aplique, o null */
function getOverride(tags: string[]): CategoryOverride | null {
  for (const tag of tags) {
    const key = CATEGORY_TAG_MAP[tag];
    if (key) return CATEGORY_OVERRIDES[key];
  }
  return null;
}

// ─── Bloque 1: Puntaje nutricional (0–100) ────────────────────────────────────
//
// Mide cuán "mala" es la tabla nutricional del producto.
// 0 = perfecto, 100 = lo peor posible.
//
// Los multiplicadores de categoría amplifican azúcares/sodio ANTES
// de calcular la penalización, de modo que la escala sigue siendo 0–1 por nutriente.

function computeNutritionScore(
  product: NormalizedProduct,
  sugarMultiplier: number,
  sodiumMultiplier: number
): number {
  const n = product.nutrients;
  const W = NUTRITION_WEIGHTS;

  const calP = linearPenalty(n.calories,                      CALORIE_THRESHOLDS.low,  CALORIE_THRESHOLDS.high);
  const sugP = linearPenalty(n.sugars        * sugarMultiplier, SUGAR_THRESHOLDS.low,   SUGAR_THRESHOLDS.high);
  const sodP = linearPenalty(n.sodium        * sodiumMultiplier, SODIUM_THRESHOLDS.low, SODIUM_THRESHOLDS.high);
  const fatP = linearPenalty(n.saturatedFat,                  SAT_FAT_THRESHOLDS.low,  SAT_FAT_THRESHOLDS.high);

  // Proteínas: bono directo (0 = sin bono, 1 = bono máximo del 6%)
  const proBonus = linearPenalty(n.proteins, PROTEIN_THRESHOLDS.low, PROTEIN_THRESHOLDS.high) * W.protein;

  const rawPenalty =
    calP * W.calories +
    sugP * W.sugars   +
    sodP * W.sodium   +
    fatP * W.saturatedFat -
    proBonus;

  // Normalizar: máximo teórico sin bono de proteínas = 0.94
  const MAX_NUTRITION_PENALTY = W.calories + W.sugars + W.sodium + W.saturatedFat;

  return clamp100((rawPenalty / MAX_NUTRITION_PENALTY) * 100);
}

// ─── Bloque 2: Puntaje de ingredientes (0–100) ────────────────────────────────
//
// Mide cuán "malos" son los ingredientes y el nivel de procesamiento.
// 0 = natural y limpio, 100 = ultra-procesado con aditivos críticos.

/**
 * Revisa el texto de ingredientes y detecta los críticos.
 * Los primeros de la lista reciben más penalización (mayor peso en el producto).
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

    // Posición 0 (más peso en el producto) → mayor penalización
    const positionFactor = idx === 0 ? 1.5 : idx <= 2 ? 1.2 : 0.8;
    totalPenalty += 12 * positionFactor;
  }

  return clamp100(100 - totalPenalty);
}

/**
 * @param novaGroup     Grupo NOVA del producto (1–4)
 * @param novaMultiplier Amplificador de la penalización NOVA (de CATEGORY_OVERRIDES)
 * @param ingredientsText Texto crudo de la lista de ingredientes
 */
function computeIngredientScore(
  novaGroup: number,
  novaMultiplier: number,
  ingredientsText: string | undefined
): number {
  const W = INGREDIENT_WEIGHTS;

  // NOVA amplificado por la categoría: min(1) para no exceder el rango
  const novaRaw = linearPenalty(novaGroup, NOVA_THRESHOLDS.low, NOVA_THRESHOLDS.high);
  const novaP   = Math.min(1, novaRaw * novaMultiplier);

  const ingQuality = computeIngredientTextScore(ingredientsText);
  const ingP       = (100 - ingQuality) / 100;

  return clamp100((novaP * W.nova + ingP * W.ingredients) * 100);
}

// ─── Constructores de texto ───────────────────────────────────────────────────

function buildSummary(
  score: number,
  profile: NutrientProfile,
  override: CategoryOverride | null,
  isDeceptive: boolean,
  isPartialData: boolean
): string {
  const issues: string[] = [];
  if (profile.sugars     === "alto") issues.push("alto contenido de azúcares");
  if (profile.sodium     === "alto") issues.push("alto sodio");
  if (profile.fat        === "alto") issues.push("grasas saturadas elevadas");
  if (profile.calories   === "alto") issues.push("alto valor calórico");
  if (profile.processing === "alto") issues.push("alto nivel de procesamiento");

  const positives: string[] = [];
  if (profile.protein === "bajo") positives.push("buena fuente de proteínas");
  if (profile.sugars  === "bajo") positives.push("bajo en azúcares");
  if (profile.sodium  === "bajo") positives.push("bajo en sodio");

  let text: string;

  if (isDeceptive) {
    // La advertencia de trampa va primero para que sea visible
    text = "⚠ Atención: a pesar de su tabla nutricional aparente, este producto es ultra-procesado (NOVA 4). "
      + "Puede usar edulcorantes, aditivos o sustitutos que no se reflejan en las calorías. ";
    if (issues.length > 0) text += `Además presenta ${issues.join(" y ")}. `;
  } else if (score >= VERDICT_THRESHOLDS.buy) {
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

  return text.trim();
}

function buildProRecommendation(
  score: number,
  frequency: ConsumptionFrequency,
  isDeceptive: boolean
): string {
  const freqMap: Record<ConsumptionFrequency, string> = {
    ocasional: "de forma ocasional (1–2 veces por semana)",
    moderado:  "máximo 3 veces por semana",
    frecuente: "no más de 1 vez por semana",
  };

  if (isDeceptive) {
    return "Aunque la tabla nutricional parece aceptable, el nivel de procesamiento (NOVA 4) indica que contiene sustancias que no se manifiestan en los macronutrientes. Se recomienda reemplazarlo por versiones sin procesar o mínimamente procesadas.";
  }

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

// ─── Desglose intermedio ──────────────────────────────────────────────────────

export interface ScoreBreakdown {
  nutritionScore:     number;  // 0–100, bloque nutricional
  ingredientScore:    number;  // 0–100, bloque ingredientes
  baseScore:          number;  // 100 – 0.60×N – 0.40×I
  categoryPenalty:    number;  // penalización plana por categoría
  deceptionPenalty:   number;  // trampa nutricional (NOVA 4 + tabla aceptable)
  confidencePenalty:  number;  // penalización por datos incompletos
  frequencyModifier:  number;  // multiplicador de frecuencia
  finalScore:         number;  // puntaje final 0–100
}

// ─── Exportaciones públicas ───────────────────────────────────────────────────

/**
 * Analiza un NormalizedProduct y devuelve un ProductAnalysis completo.
 *
 * @param product    Producto normalizado proveniente del servicio OFF
 * @param frequency  Con qué frecuencia lo consumirá el usuario
 * @param isPro      Plan Pro → incluye recomendación personalizada extendida
 */
export function scoreProduct(
  product: NormalizedProduct,
  frequency: ConsumptionFrequency,
  isPro: boolean
): ProductAnalysis {
  const { breakdown, nutrientProfile, isDeceptive } = _computeInternal(product, frequency);

  const override       = getOverride(product.categoriesTags);
  const isPartialData  =
    product.dataQuality.completeness < 0.6 &&
    product.dataQuality.source !== "mock";

  const verdict: Verdict =
    breakdown.finalScore >= VERDICT_THRESHOLDS.buy      ? "lo_compro"
    : breakdown.finalScore >= VERDICT_THRESHOLDS.caution ? "lo_compro_con_matiz"
    : "no_lo_compro";

  return {
    barcode:           product.barcode,
    productName:       product.name,
    imageUrl:          product.imageUrl,
    score:             breakdown.finalScore,
    verdict,
    summary:           buildSummary(breakdown.finalScore, nutrientProfile, override, isDeceptive, isPartialData),
    proRecommendation: isPro ? buildProRecommendation(breakdown.finalScore, frequency, isDeceptive) : undefined,
    nutrients:         nutrientProfile,
    nutrientValues:    product.nutrients,
    novaGroup:         product.novaGroup,
    frequency,
    analyzedAt:        new Date().toISOString(),
    dataQuality:       product.dataQuality,
  };
}

/**
 * Versión extendida que expone el desglose por bloques.
 * Útil para tests, depuración y futura pantalla de detalle.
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

// ─── Cálculo interno ──────────────────────────────────────────────────────────

function _computeInternal(
  product: NormalizedProduct,
  frequency: ConsumptionFrequency
): { breakdown: ScoreBreakdown; nutrientProfile: NutrientProfile; isDeceptive: boolean } {

  const override       = getOverride(product.categoriesTags);
  const sugarMult      = override?.sugarMultiplier  ?? 1.0;
  const sodiumMult     = override?.sodiumMultiplier ?? 1.0;
  const novaMultiplier = override?.novaMultiplier   ?? 1.0;

  // ── Bloque 1: tabla nutricional (60 %) ────────────────────────────────────
  const nutritionScore = computeNutritionScore(product, sugarMult, sodiumMult);

  // ── Bloque 2: ingredientes + NOVA amplificado (40 %) ──────────────────────
  const ingredientScore = computeIngredientScore(
    product.novaGroup,
    novaMultiplier,
    product.ingredientsText
  );

  // ── Puntaje base: fórmula 60/40 exacta ───────────────────────────────────
  const baseScore = clamp100(
    100 -
    nutritionScore  * BLOCK_WEIGHTS.nutrition -
    ingredientScore * BLOCK_WEIGHTS.ingredients
  );

  // ── Penalización plana de categoría ───────────────────────────────────────
  const categoryPenalty = override?.flatPenalty ?? 0;

  // ── Trampa nutricional ────────────────────────────────────────────────────
  // Detecta productos NOVA 4 cuya tabla nutricional parece aceptable:
  // el consumidor podría elegirlo creyendo que es saludable.
  // Ejemplos: bebidas zero (0 cal pero NOVA 4), snacks "fit", cereales "sin azúcar".
  const isDeceptive =
    product.novaGroup === 4 &&
    nutritionScore < DECEPTION_RULE.nutritionScoreThreshold;
  const deceptionPenalty = isDeceptive ? DECEPTION_RULE.penalty : 0;

  // ── Penalización de confianza (datos parciales) ───────────────────────────
  const { completeness, source } = product.dataQuality;
  const confidencePenalty =
    completeness < 0.6 && source !== "mock"
      ? Math.round((0.6 - completeness) * 20)   // máx 12 pts
      : 0;

  // ── Modificador de frecuencia ─────────────────────────────────────────────
  const frequencyModifier = FREQUENCY_MODIFIERS[frequency];
  const finalScore = clamp100(
    (baseScore - categoryPenalty - deceptionPenalty - confidencePenalty) * frequencyModifier
  );

  // ── Perfil de nutrientes para los chips de la UI ──────────────────────────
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
    deceptionPenalty,
    confidencePenalty,
    frequencyModifier,
    finalScore,
  };

  return { breakdown, nutrientProfile, isDeceptive };
}
