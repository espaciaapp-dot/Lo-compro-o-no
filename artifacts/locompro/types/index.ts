// Core types for the Lo Compro o No app

export type ConsumptionFrequency = "ocasional" | "moderado" | "frecuente";

export type Verdict = "lo_compro" | "lo_compro_con_matiz" | "no_lo_compro";

export type NutrientLevel = "bajo" | "medio" | "alto";

export type ProcessingLevel = "bajo" | "medio" | "alto";

// ─── Nutrient values — all per 100g / 100ml ──────────────────────────────────

export interface NutrientValues {
  calories: number;      // kcal
  sugars: number;        // g
  sodium: number;        // g
  saturatedFat: number;  // g
  fat: number;           // g
  proteins: number;      // g
}

// ─── Data quality metadata ────────────────────────────────────────────────────

export type DataSource = "api" | "mock" | "partial";

export interface DataQuality {
  /** 0–1: fraction of expected nutrient fields actually present in the API */
  completeness: number;
  /** Names of fields that were absent and defaulted */
  missingFields: string[];
  /** Where the data came from */
  source: DataSource;
}

// ─── Normalized product — clean object after parsing the API response ─────────

export interface NormalizedProduct {
  barcode: string;
  name: string;                     // never empty — fallback applied
  imageUrl: string | undefined;
  nutrients: NutrientValues;
  ingredientsText: string | undefined;
  novaGroup: 1 | 2 | 3 | 4;        // defaults to 3 (processed) if unknown
  categoriesTags: string[];
  nutriscoreGrade: string | undefined;
  dataQuality: DataQuality;
}

// ─── Nutrient profile for display chips ──────────────────────────────────────

export interface NutrientProfile {
  calories: NutrientLevel;
  sugars: NutrientLevel;
  sodium: NutrientLevel;
  fat: NutrientLevel;
  protein: NutrientLevel;
  processing: ProcessingLevel;
}

// ─── Final analysis result ────────────────────────────────────────────────────

export interface ProductAnalysis {
  barcode: string;
  productName: string;
  imageUrl?: string;
  score: number;                    // 1–100 (higher = healthier)
  verdict: Verdict;
  summary: string;
  proRecommendation?: string;       // only for Pro plan
  nutrients: NutrientProfile;
  nutrientValues?: NutrientValues;  // actual numbers per 100g/ml, for display
  novaGroup?: 1 | 2 | 3 | 4;       // for processing chip numeric display
  frequency: ConsumptionFrequency;
  analyzedAt: string;               // ISO date string
  dataQuality: DataQuality;         // propagated from NormalizedProduct
}

export type PlanType = "free" | "pro";
