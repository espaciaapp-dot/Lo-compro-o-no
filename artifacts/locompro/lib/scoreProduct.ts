// scoreProduct — the core analysis engine for Lo Compro o No
// Weights: 60% nutritional table, 40% ingredients + processing

import {
  ConsumptionFrequency,
  NutrientProfile,
  ProductAnalysis,
  RawProduct,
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

// ─── Internal helpers ─────────────────────────────────────────────────────────

/** Clamp a value between 0 and 100 */
function clamp(val: number): number {
  return Math.max(0, Math.min(100, Math.round(val)));
}

/** Calculate penalty (0–1) for a nutrient value between low/high thresholds */
function linearPenalty(value: number, low: number, high: number): number {
  if (value <= low) return 0;
  if (value >= high) return 1;
  return (value - low) / (high - low);
}

/** Detect product category override from categories_tags array */
function getOverride(
  tags: string[] | undefined
): (typeof CATEGORY_OVERRIDES)[string] | null {
  if (!tags) return null;
  for (const tag of tags) {
    const key = CATEGORY_TAG_MAP[tag];
    if (key) return CATEGORY_OVERRIDES[key];
  }
  return null;
}

/** Score ingredients based on critical ingredient presence and order */
function scoreIngredients(ingredientsText: string | undefined): number {
  if (!ingredientsText) return 50; // neutral if unknown

  const lowerText = ingredientsText.toLowerCase();
  const parts = lowerText.split(",").map((s) => s.trim());

  let penalty = 0;
  CRITICAL_INGREDIENTS.forEach((ingredient) => {
    const index = parts.findIndex((part) => part.includes(ingredient));
    if (index === -1) return;

    // Earlier in ingredient list = heavier penalty (ingredients sorted by weight)
    const positionFactor = index === 0 ? 1.5 : index <= 2 ? 1.2 : 0.8;
    penalty += 12 * positionFactor;
  });

  // Ingredient quality score: 0 (terrible) → 100 (clean)
  return clamp(100 - penalty);
}

/** Build a human-readable summary based on score, nutrients, and frequency */
function buildSummary(
  score: number,
  nutrients: NutrientProfile,
  frequency: ConsumptionFrequency,
  override: (typeof CATEGORY_OVERRIDES)[string] | null,
  productName: string
): string {
  const issues: string[] = [];

  if (nutrients.sugars === "alto") issues.push("alto contenido de azúcares");
  if (nutrients.sodium === "alto") issues.push("alto sodio");
  if (nutrients.fat === "alto") issues.push("grasas elevadas");
  if (nutrients.calories === "alto") issues.push("alto valor calórico");
  if (nutrients.processing === "alto") issues.push("alto nivel de procesamiento");

  const positives: string[] = [];
  if (nutrients.protein === "bajo") positives.push("buena fuente de proteínas"); // inverted
  if (nutrients.sugars === "bajo") positives.push("bajo en azúcares");
  if (nutrients.sodium === "bajo") positives.push("bajo en sodio");

  let base = "";
  if (score >= VERDICT_THRESHOLDS.buy) {
    base =
      issues.length > 0
        ? `Producto aceptable. Presenta ${issues.join(" y ")}.`
        : "Producto con buena calidad nutricional.";
  } else if (score >= VERDICT_THRESHOLDS.caution) {
    base =
      issues.length > 0
        ? `Consume con moderación. Tiene ${issues.join(" y ")}.`
        : "Puede consumirse ocasionalmente como parte de una dieta equilibrada.";
  } else {
    base =
      issues.length > 0
        ? `No recomendado. Presenta ${issues.join(", ")}.`
        : "Su composición no es favorable para el consumo regular.";
  }

  if (override?.note) base += ` ${override.note}`;

  if (positives.length > 0) {
    base += ` Destaca su ${positives.join(" y ")}.`;
  }

  return base;
}

/** Build a Pro-exclusive personalized recommendation */
function buildProRecommendation(
  score: number,
  frequency: ConsumptionFrequency,
  nutrients: NutrientProfile
): string {
  const freqMap = {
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
 * scoreProduct — analyses a raw Open Food Facts product and returns
 * a full ProductAnalysis including score, verdict, nutrients, and summaries.
 */
export function scoreProduct(
  raw: RawProduct,
  frequency: ConsumptionFrequency,
  isPro: boolean
): ProductAnalysis {
  const p = raw.product;
  const n = p.nutriments ?? {};
  const override = getOverride(p.categories_tags);

  // ── 1. Nutrient values ─────────────────────────────────────────────────────
  const calories = n["energy-kcal_100g"] ?? 0;
  const sugars = n.sugars_100g ?? 0;
  const sodium = n.sodium_100g ?? 0;
  const satFat = n["saturated-fat_100g"] ?? 0;
  const protein = n.proteins_100g ?? 0;
  const novaGroup = p.nova_group ?? 3;

  // ── 2. Apply category multipliers ─────────────────────────────────────────
  const sugarMult = override?.sugarMultiplier ?? 1.0;
  const sodiumMult = override?.sodiumMultiplier ?? 1.0;
  const caloriePenalty = override?.caloriePenalty ?? 0;

  // ── 3. Nutritional sub-scores (0–100, higher = worse) ─────────────────────
  const calPenalty =
    linearPenalty(calories, CALORIE_THRESHOLDS.low, CALORIE_THRESHOLDS.high) *
    SCORE_WEIGHTS.calories;
  const sugarPenalty =
    linearPenalty(sugars * sugarMult, SUGAR_THRESHOLDS.low, SUGAR_THRESHOLDS.high) *
    SCORE_WEIGHTS.sugars;
  const sodiumPenalty =
    linearPenalty(sodium * sodiumMult, SODIUM_THRESHOLDS.low, SODIUM_THRESHOLDS.high) *
    SCORE_WEIGHTS.sodium;
  const fatPenalty =
    linearPenalty(satFat, SAT_FAT_THRESHOLDS.low, SAT_FAT_THRESHOLDS.high) *
    SCORE_WEIGHTS.satFat;
  // Protein: higher = better → inverted penalty
  const proteinBonus =
    (1 - linearPenalty(protein, PROTEIN_THRESHOLDS.low, PROTEIN_THRESHOLDS.high)) *
    SCORE_WEIGHTS.protein;

  const nutritionPenalty =
    calPenalty + sugarPenalty + sodiumPenalty + fatPenalty - proteinBonus;

  // ── 4. Processing sub-score ────────────────────────────────────────────────
  const processingPenalty =
    linearPenalty(novaGroup, NOVA_THRESHOLDS.low, NOVA_THRESHOLDS.high) *
    SCORE_WEIGHTS.processing;

  // ── 5. Ingredient quality ──────────────────────────────────────────────────
  const ingredientScore = scoreIngredients(p.ingredients_text);
  const ingredientPenalty =
    ((100 - ingredientScore) / 100) * SCORE_WEIGHTS.ingredientQuality;

  // ── 6. Raw score (100 = perfect) ──────────────────────────────────────────
  const rawScore = 100 - nutritionPenalty - processingPenalty - ingredientPenalty - caloriePenalty;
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

  // ── 8. Nutrient profile for chips ─────────────────────────────────────────
  const nutrients: NutrientProfile = {
    calories: getLevel(calories, CALORIE_THRESHOLDS.low, CALORIE_THRESHOLDS.high),
    sugars: getLevel(sugars, SUGAR_THRESHOLDS.low, SUGAR_THRESHOLDS.high),
    sodium: getLevel(sodium, SODIUM_THRESHOLDS.low, SODIUM_THRESHOLDS.high),
    fat: getLevel(satFat, SAT_FAT_THRESHOLDS.low, SAT_FAT_THRESHOLDS.high),
    protein: getLevel(protein, PROTEIN_THRESHOLDS.low, PROTEIN_THRESHOLDS.high, true),
    processing: getLevel(novaGroup, NOVA_THRESHOLDS.low, NOVA_THRESHOLDS.high),
  };

  // ── 9. Summaries ───────────────────────────────────────────────────────────
  const summary = buildSummary(
    finalScore,
    nutrients,
    frequency,
    override,
    p.product_name ?? "Producto"
  );
  const proRecommendation = isPro
    ? buildProRecommendation(finalScore, frequency, nutrients)
    : undefined;

  return {
    barcode: raw.code,
    productName: p.product_name ?? "Producto sin nombre",
    imageUrl: p.image_front_url,
    score: finalScore,
    verdict,
    summary,
    proRecommendation,
    nutrients,
    frequency,
    analyzedAt: new Date().toISOString(),
  };
}
