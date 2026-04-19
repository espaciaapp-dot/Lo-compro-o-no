// Core types for the Lo Compro o No app

export type ConsumptionFrequency = "ocasional" | "moderado" | "frecuente";

export type Verdict = "lo_compro" | "lo_compro_con_matiz" | "no_lo_compro";

export type NutrientLevel = "bajo" | "medio" | "alto";

export type ProcessingLevel = "bajo" | "medio" | "alto";

export interface NutrientProfile {
  calories: NutrientLevel;
  sugars: NutrientLevel;
  sodium: NutrientLevel;
  fat: NutrientLevel;
  protein: NutrientLevel;
  processing: ProcessingLevel;
}

export interface ProductAnalysis {
  barcode: string;
  productName: string;
  imageUrl?: string;
  score: number; // 1–100 (higher = healthier)
  verdict: Verdict;
  summary: string;
  proRecommendation?: string; // only for Pro plan
  nutrients: NutrientProfile;
  frequency: ConsumptionFrequency;
  analyzedAt: string; // ISO date string
}

export interface RawProduct {
  code: string;
  product: {
    product_name?: string;
    image_front_url?: string;
    nutriments?: {
      "energy-kcal_100g"?: number;
      sugars_100g?: number;
      sodium_100g?: number;
      "saturated-fat_100g"?: number;
      fat_100g?: number;
      proteins_100g?: number;
    };
    ingredients_text?: string;
    nova_group?: number; // 1–4 processing level
    nutriscore_grade?: string;
    categories_tags?: string[];
  };
  status: number;
}

export type PlanType = "free" | "pro";
