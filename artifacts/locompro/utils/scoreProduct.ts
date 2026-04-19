/**
 * scoreProduct.ts — motor de análisis nutricional de Lo Compro o No
 *
 * Recibe un NormalizedProduct ya validado y devuelve un ProductAnalysis completo.
 *
 * Pesos:
 *   60%  tabla nutricional (calorías, azúcares, sodio, grasas saturadas, proteínas)
 *   40%  ingredientes + nivel de procesamiento NOVA
 *
 * Ajuste de confianza:
 *   Si el producto tiene completeness < 0.6 (datos muy parciales) se aplica
 *   una penalización de hasta 8 puntos para reflejar la incertidumbre.
 */

import {
  ConsumptionFrequency,
  NormalizedProduct,
  NutrientProfile,
  ProductAnalysis,
  Verdict,
} from "@/types";
import {
  CALORIE_THRESHOLDS,
  CATEGORY_TAG_MAP,
  CATEGORY_OVERRIDES,
  CRITICAL_INGREDIENTS,
  FREQUENCY_MODIFIERS,
  NOVA_THRESHOLDS,
  PROTEIN_THRESHOLDS,
  SAT_FAT_THRESHOLDS,
  SODIUM_THRESHOLDS,
  SUGAR_THRESHOLDS,
  SCORE_WEIGHTS,
  VERDICT_THRESHOLDS,
  getLevel,
} from "@/constants/rules";

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Clamp and round to [0, 100] */
function clamp(val: number): number {
  return Math.max(0, Math.min(100, Math.round(val)));
}

/**
 * Linear penalty in [0, 1]:
 *   value ≤ low  → 0  (no penalty)
 *   value ≥ high → 1  (full penalty)
 *   between      → proportional
 */
function linearPenalty(value: number, low: number, high: number): number {
  if (value <= low) return 0;
  if (value >= high) return 1;
  return (value - low) / (high - low);
}

/** Find a category override for this product based on its OFF category tags */
function getOverride(
  tags: string[]
): (typeof CATEGORY_OVERRIDES)[string] | null {
  for (const tag of tags) {
    const key = CATEGORY_TAG_MAP[tag];
    if (key) return CATEGORY_OVERRIDES[key];
  }
  return null;
}

/**
 * Score ingredient text (0 = very bad, 100 = clean).
 * Penalises each critical ingredient found; position matters — early in the
 * ingredients list (by weight) = heavier penalty.
 */
function scoreIngredients(text: string | undefined): number {
  if (!text) return 50; // neutral if ingredient list unknown

  const lower = text.toLowerCase();
  const parts = lower.split(",").map((s) => s.trim());

  let penalty = 0;
  for (const ingredient of CRITICAL_INGREDIENTS) {
    const idx = parts.findIndex((p) => p.includes(ingredient));
    if (idx === -1) continue;
    const pos = idx === 0 ? 1.5 : idx <= 2 ? 1.2 : 0.8;
    penalty += 12 * pos;
  }

  return clamp(100 - penalty);
}

// ─── Summary builders ─────────────────────────────────────────────────────────

function buildSummary(
  score: number,
  profile: NutrientProfile,
  frequency: ConsumptionFrequency,
  override: (typeof CATEGORY_OVERRIDES)[string] | null,
  name: string,
  isPartialData: boolean
): string {
  const issues: string[] = [];
  if (profile.sugars === "alto") issues.push("alto contenido de azúcares");
  if (profile.sodium === "alto") issues.push("alto sodio");
  if (profile.fat === "alto") issues.push("grasas saturadas elevadas");
  if (profile.calories === "alto") issues.push("alto valor calórico");
  if (profile.processing === "alto") issues.push("alta procesamiento industrial");

  const positives: string[] = [];
  if (profile.protein === "bajo") positives.push("buena fuente de proteínas");
  if (profile.sugars === "bajo") positives.push("bajo en azúcares");
  if (profile.sodium === "bajo") positives.push("bajo en sodio");

  let base: string;

  if (score >= VERDICT_THRESHOLDS.buy) {
    base =
      issues.length > 0
        ? `Producto aceptable. Presenta ${issues.join(" y ")}.`
        : "Producto con buena calidad nutricional.";
  } else if (score >= VERDICT_THRESHOLDS.caution) {
    base =
      issues.length > 0
        ? `Consume con moderación. Tiene ${issues.join(" y ")}.`
        : "Puede consumirse ocasionalmente dentro de una dieta equilibrada.";
  } else {
    base =
      issues.length > 0
        ? `No recomendado. Presenta ${issues.join(", ")}.`
        : "Su composición no es favorable para el consumo regular.";
  }

  if (override?.note) base += ` ${override.note}`;
  if (positives.length > 0) base += ` Destaca su ${positives.join(" y ")}.`;
  if (isPartialData) {
    base += " (Datos nutricionales incompletos — análisis estimado.)";
  }

  return base;
}

function buildProRecommendation(
  score: number,
  frequency: ConsumptionFrequency,
  profile: NutrientProfile
): string {
  const freqMap: Record<ConsumptionFrequency, string> = {
    ocasional: "de forma ocasional (1–2 veces por semana)",
    moderado: "máximo 3 veces por semana",
    frecuente: "no más de 1 vez por semana",
  };

  if (score >= VERDICT_THRESHOLDS.buy) {
    return `Puede incluirse ${freqMap[frequency]} sin inconvenientes dentro de una dieta balanceada.`;
  }

  if (score >= VERDICT_THRESHOLDS.caution) {
    const limit =
      frequency === "frecuente"
        ? "una vez por semana como máximo"
        : "de forma ocasional";
    return `Si lo consumís con frecuencia, reducí la porción y combínalo con alimentos frescos. Recomendado ${limit}.`;
  }

  return `Dado su perfil nutricional, se recomienda reemplazarlo por alternativas menos procesadas. Si lo consumís, limitarlo a ${freqMap.ocasional} y en porciones pequeñas.`;
}

// ─── Main export ──────────────────────────────────────────────────────────────

/**
 * Analyse a normalized product and return a full ProductAnalysis.
 *
 * @param product  NormalizedProduct from the service layer (never raw API shape)
 * @param frequency  How often the user plans to consume this product
 * @param isPro  Whether to include the Pro recommendation text
 */
export function scoreProduct(
  product: NormalizedProduct,
  frequency: ConsumptionFrequency,
  isPro: boolean
): ProductAnalysis {
  const { nutrients: n, categoriesTags, ingredientsText, novaGroup } = product;
  const override = getOverride(categoriesTags);

  // ── 1. Category multipliers ────────────────────────────────────────────────
  const sugarMult = override?.sugarMultiplier ?? 1.0;
  const sodiumMult = override?.sodiumMultiplier ?? 1.0;
  const extraCaloriePenalty = override?.caloriePenalty ?? 0;

  // ── 2. Nutritional penalties (0–weight, higher = worse) ────────────────────
  const calPenalty =
    linearPenalty(n.calories, CALORIE_THRESHOLDS.low, CALORIE_THRESHOLDS.high) *
    SCORE_WEIGHTS.calories;

  const sugarPenalty =
    linearPenalty(
      n.sugars * sugarMult,
      SUGAR_THRESHOLDS.low,
      SUGAR_THRESHOLDS.high
    ) * SCORE_WEIGHTS.sugars;

  const sodiumPenalty =
    linearPenalty(
      n.sodium * sodiumMult,
      SODIUM_THRESHOLDS.low,
      SODIUM_THRESHOLDS.high
    ) * SCORE_WEIGHTS.sodium;

  const fatPenalty =
    linearPenalty(n.saturatedFat, SAT_FAT_THRESHOLDS.low, SAT_FAT_THRESHOLDS.high) *
    SCORE_WEIGHTS.satFat;

  // Protein: inverted — more protein = less penalty
  const proteinBonus =
    (1 -
      linearPenalty(n.proteins, PROTEIN_THRESHOLDS.low, PROTEIN_THRESHOLDS.high)) *
    SCORE_WEIGHTS.protein;

  const nutritionPenalty =
    calPenalty + sugarPenalty + sodiumPenalty + fatPenalty - proteinBonus;

  // ── 3. Processing penalty ──────────────────────────────────────────────────
  const processingPenalty =
    linearPenalty(novaGroup, NOVA_THRESHOLDS.low, NOVA_THRESHOLDS.high) *
    SCORE_WEIGHTS.processing;

  // ── 4. Ingredient quality penalty ─────────────────────────────────────────
  const ingredientScore = scoreIngredients(ingredientsText);
  const ingredientPenalty =
    ((100 - ingredientScore) / 100) * SCORE_WEIGHTS.ingredientQuality;

  // ── 5. Data confidence adjustment ─────────────────────────────────────────
  // If completeness < 0.6 we reduce the score slightly to signal uncertainty.
  // Max reduction: 8 points (when completeness = 0)
  const { completeness } = product.dataQuality;
  const isPartialData = completeness < 0.6 && product.dataQuality.source !== "mock";
  const confidencePenalty = isPartialData
    ? Math.round((0.6 - completeness) * 20) // up to 8 points deduction
    : 0;

  // ── 6. Raw → final score ───────────────────────────────────────────────────
  const rawScore =
    100 -
    nutritionPenalty -
    processingPenalty -
    ingredientPenalty -
    extraCaloriePenalty -
    confidencePenalty;

  const frequencyMod = FREQUENCY_MODIFIERS[frequency];
  const finalScore = clamp(rawScore * frequencyMod);

  // ── 7. Verdict ─────────────────────────────────────────────────────────────
  let verdict: Verdict;
  if (finalScore >= VERDICT_THRESHOLDS.buy) {
    verdict = "lo_compro";
  } else if (finalScore >= VERDICT_THRESHOLDS.caution) {
    verdict = "lo_compro_con_matiz";
  } else {
    verdict = "no_lo_compro";
  }

  // ── 8. Nutrient profile for display chips ─────────────────────────────────
  const nutrientProfile: NutrientProfile = {
    calories: getLevel(n.calories, CALORIE_THRESHOLDS.low, CALORIE_THRESHOLDS.high),
    sugars: getLevel(n.sugars, SUGAR_THRESHOLDS.low, SUGAR_THRESHOLDS.high),
    sodium: getLevel(n.sodium, SODIUM_THRESHOLDS.low, SODIUM_THRESHOLDS.high),
    fat: getLevel(n.saturatedFat, SAT_FAT_THRESHOLDS.low, SAT_FAT_THRESHOLDS.high),
    protein: getLevel(
      n.proteins,
      PROTEIN_THRESHOLDS.low,
      PROTEIN_THRESHOLDS.high,
      true
    ),
    processing: getLevel(novaGroup, NOVA_THRESHOLDS.low, NOVA_THRESHOLDS.high),
  };

  // ── 9. Summaries ───────────────────────────────────────────────────────────
  const summary = buildSummary(
    finalScore,
    nutrientProfile,
    frequency,
    override,
    product.name,
    isPartialData
  );

  const proRecommendation = isPro
    ? buildProRecommendation(finalScore, frequency, nutrientProfile)
    : undefined;

  return {
    barcode: product.barcode,
    productName: product.name,
    imageUrl: product.imageUrl,
    score: finalScore,
    verdict,
    summary,
    proRecommendation,
    nutrients: nutrientProfile,
    frequency,
    analyzedAt: new Date().toISOString(),
    dataQuality: product.dataQuality,
  };
}
