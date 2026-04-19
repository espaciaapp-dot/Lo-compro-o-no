/**
 * openFoodFacts.ts
 *
 * Service layer for the Open Food Facts API.
 * Responsibilities:
 *  1. Fetch raw JSON from the OFF v0 API
 *  2. Parse and validate every field in one place
 *  3. Return a fully-typed NormalizedProduct with DataQuality metadata
 *  4. Fall back gracefully to mock data when the API fails or a product is unknown
 *
 * Consumers (scoreProduct, UI) should NEVER read from the raw API shape.
 */

import { DataQuality, DataSource, NormalizedProduct, NutrientValues } from "@/types";

// ─── Constants ────────────────────────────────────────────────────────────────

const OFF_BASE = "https://world.openfoodfacts.org/api/v0/product";
const USER_AGENT = "LoComproONo/1.0 (contact@locompro.app)";
const FETCH_TIMEOUT_MS = 10_000;

/** Fields we expect to find in nutriments — used for completeness scoring */
const EXPECTED_NUTRIENT_KEYS = [
  "energy-kcal_100g",
  "sugars_100g",
  "sodium_100g",
  "saturated-fat_100g",
  "fat_100g",
  "proteins_100g",
] as const;

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Fetch and normalize a product by barcode.
 *
 * Always resolves — never rejects. On any failure (network, timeout, product
 * not found, malformed response) returns a mock NormalizedProduct flagged
 * with `dataQuality.source = "mock"`.
 */
export async function fetchProduct(barcode: string): Promise<NormalizedProduct> {
  try {
    const controller = new AbortController();
    const tid = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

    const res = await fetch(`${OFF_BASE}/${barcode}.json`, {
      signal: controller.signal,
      headers: { "User-Agent": USER_AGENT },
    });
    clearTimeout(tid);

    if (!res.ok) {
      return getMockProduct(barcode, `HTTP ${res.status}`);
    }

    const json = await res.json();
    return parseOFFResponse(json, barcode);
  } catch (err) {
    const reason = err instanceof Error ? err.message : "unknown error";
    return getMockProduct(barcode, reason);
  }
}

// ─── Parser ───────────────────────────────────────────────────────────────────

/**
 * Parse a raw OFF API response into a NormalizedProduct.
 * Any field absent in the response is defaulted safely.
 */
function parseOFFResponse(data: unknown, barcode: string): NormalizedProduct {
  // Guard: must be an object
  if (!data || typeof data !== "object") {
    return getMockProduct(barcode, "invalid response shape");
  }

  const d = data as Record<string, unknown>;

  // Product not found (status 0) or missing product object
  if (d["status"] !== 1 || !d["product"] || typeof d["product"] !== "object") {
    return getMockProduct(barcode, "product not found");
  }

  const p = d["product"] as Record<string, unknown>;

  // ── Product name ────────────────────────────────────────────────────────────
  const name = pickString(p, [
    "product_name_es",
    "product_name",
    "abbreviated_product_name",
    "generic_name",
  ]) ?? "Producto sin nombre";

  // ── Image ────────────────────────────────────────────────────────────────────
  const imageUrl = pickString(p, [
    "image_front_small_url",
    "image_front_url",
    "image_url",
  ]) ?? undefined;

  // ── Ingredients ───────────────────────────────────────────────────────────────
  const ingredientsText =
    pickString(p, ["ingredients_text_es", "ingredients_text"]) ?? undefined;

  // ── NOVA group ────────────────────────────────────────────────────────────────
  const novaRaw = toNumber(p["nova_group"]);
  const novaGroup = clampNova(novaRaw);

  // ── Nutriscore ────────────────────────────────────────────────────────────────
  const nutriscoreGrade =
    typeof p["nutriscore_grade"] === "string"
      ? p["nutriscore_grade"].toLowerCase()
      : undefined;

  // ── Categories ────────────────────────────────────────────────────────────────
  const categoriesTags = parseStringArray(p["categories_tags"]);

  // ── Nutriments ────────────────────────────────────────────────────────────────
  const rawNutriments =
    p["nutriments"] && typeof p["nutriments"] === "object"
      ? (p["nutriments"] as Record<string, unknown>)
      : {};

  const { values: nutrients, missing: missingFields } =
    normalizeNutriments(rawNutriments);

  // ── Data quality ──────────────────────────────────────────────────────────────
  // Extra optional enrichment fields also contribute to completeness
  const extraPresent = [ingredientsText, novaRaw, nutriscoreGrade].filter(
    Boolean
  ).length;
  const nutrientPresent = EXPECTED_NUTRIENT_KEYS.length - missingFields.length;
  const totalFields = EXPECTED_NUTRIENT_KEYS.length + 3; // 3 extra fields
  const completeness = (nutrientPresent + extraPresent) / totalFields;

  const source: DataSource =
    completeness >= 0.8 ? "api" : completeness >= 0.4 ? "partial" : "mock";

  const dataQuality: DataQuality = {
    completeness: parseFloat(completeness.toFixed(2)),
    missingFields,
    source,
  };

  return {
    barcode,
    name,
    imageUrl,
    nutrients,
    ingredientsText,
    novaGroup,
    categoriesTags,
    nutriscoreGrade,
    dataQuality,
  };
}

// ─── Nutriment normalizer ─────────────────────────────────────────────────────

interface NutrimentResult {
  values: NutrientValues;
  missing: string[];
}

/**
 * Extract nutrient values from the nutriments sub-object.
 * Returns safe numeric defaults and a list of missing field names.
 */
function normalizeNutriments(n: Record<string, unknown>): NutrimentResult {
  const missing: string[] = [];

  function get(
    keys: string[],
    label: string,
    fallback: number
  ): number {
    for (const key of keys) {
      const v = toNumber(n[key]);
      if (v !== null) return v;
    }
    missing.push(label);
    return fallback;
  }

  const calories = get(
    ["energy-kcal_100g", "energy_100g"],
    "energy-kcal_100g",
    0
  );

  // OFF sometimes stores energy in kJ only — convert if kcal missing
  const correctedCalories =
    calories === 0 && toNumber(n["energy_100g"]) !== null
      ? Math.round((toNumber(n["energy_100g"]) ?? 0) / 4.184)
      : calories;

  const sugars = get(["sugars_100g"], "sugars_100g", 0);
  const sodium = get(["sodium_100g", "salt_100g"], "sodium_100g", 0);
  // If salt is given instead of sodium: salt / 2.5 ≈ sodium
  const correctedSodium =
    sodium === 0 && toNumber(n["salt_100g"]) !== null
      ? parseFloat(((toNumber(n["salt_100g"]) ?? 0) / 2.5).toFixed(4))
      : sodium;

  const saturatedFat = get(
    ["saturated-fat_100g", "saturated_fat_100g"],
    "saturated-fat_100g",
    0
  );
  const fat = get(["fat_100g"], "fat_100g", 0);
  const proteins = get(["proteins_100g", "protein_100g"], "proteins_100g", 0);

  return {
    values: {
      calories: correctedCalories,
      sugars,
      sodium: correctedSodium,
      saturatedFat,
      fat,
      proteins,
    },
    missing,
  };
}

// ─── Mock data ────────────────────────────────────────────────────────────────

const MOCK_PRODUCTS: Omit<NormalizedProduct, "barcode" | "dataQuality">[] = [
  {
    name: "Galletas de Avena y Miel",
    imageUrl: undefined,
    nutrients: {
      calories: 420,
      sugars: 18,
      sodium: 0.35,
      saturatedFat: 3.5,
      fat: 12,
      proteins: 7,
    },
    ingredientsText:
      "harina de trigo, avena, azúcar, aceite vegetal, miel, sal, bicarbonato de sodio",
    novaGroup: 3,
    categoriesTags: ["en:snacks", "en:sweet-snacks"],
    nutriscoreGrade: "c",
  },
  {
    name: "Jugo de Naranja con Vitaminas",
    imageUrl: undefined,
    nutrients: {
      calories: 45,
      sugars: 9,
      sodium: 0.01,
      saturatedFat: 0,
      fat: 0,
      proteins: 0.7,
    },
    ingredientsText:
      "jugo de naranja reconstituido, vitamina C, vitamina D, acidulante ácido cítrico",
    novaGroup: 2,
    categoriesTags: ["en:beverages", "en:juices-and-nectars"],
    nutriscoreGrade: "b",
  },
  {
    name: "Yogur Griego Natural",
    imageUrl: undefined,
    nutrients: {
      calories: 97,
      sugars: 4,
      sodium: 0.05,
      saturatedFat: 1.5,
      fat: 3,
      proteins: 10,
    },
    ingredientsText: "leche desnatada, leche entera, fermentos lácticos",
    novaGroup: 1,
    categoriesTags: ["en:dairy", "en:yogurts"],
    nutriscoreGrade: "a",
  },
  {
    name: "Papas Fritas Sabor Crema",
    imageUrl: undefined,
    nutrients: {
      calories: 520,
      sugars: 2,
      sodium: 0.7,
      saturatedFat: 5.5,
      fat: 30,
      proteins: 6,
    },
    ingredientsText:
      "papa, aceite de girasol, sal, aromatizante, colorante E160c, potenciador de sabor glutamato monosódico",
    novaGroup: 4,
    categoriesTags: ["en:snacks", "en:chips-and-crisps", "en:salty-snacks"],
    nutriscoreGrade: "d",
  },
  {
    name: "Leche Entera Pasteurizada",
    imageUrl: undefined,
    nutrients: {
      calories: 63,
      sugars: 4.7,
      sodium: 0.04,
      saturatedFat: 2,
      fat: 3.5,
      proteins: 3.2,
    },
    ingredientsText: "leche entera pasteurizada",
    novaGroup: 1,
    categoriesTags: ["en:dairy", "en:milks"],
    nutriscoreGrade: "b",
  },
];

const MOCK_QUALITY: DataQuality = {
  completeness: 1,
  missingFields: [],
  source: "mock",
};

function getMockProduct(barcode: string, _reason?: string): NormalizedProduct {
  const idx = (parseInt(barcode.slice(-1)) || 0) % MOCK_PRODUCTS.length;
  return {
    ...MOCK_PRODUCTS[idx],
    barcode,
    dataQuality: MOCK_QUALITY,
  };
}

// ─── Utilities ────────────────────────────────────────────────────────────────

/** Try to parse a value as a finite number. Returns null if it can't be done. */
function toNumber(v: unknown): number | null {
  if (typeof v === "number" && isFinite(v)) return v;
  if (typeof v === "string") {
    const n = parseFloat(v);
    if (isFinite(n)) return n;
  }
  return null;
}

/** Try each key in order, return the first non-empty string found */
function pickString(
  obj: Record<string, unknown>,
  keys: string[]
): string | null {
  for (const k of keys) {
    const v = obj[k];
    if (typeof v === "string" && v.trim().length > 0) return v.trim();
  }
  return null;
}

/** Parse a value that should be a string[]. Returns [] if malformed. */
function parseStringArray(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  return v.filter((item): item is string => typeof item === "string");
}

/** Clamp NOVA group to the 1–4 range, defaulting to 3 if invalid. */
function clampNova(v: number | null): 1 | 2 | 3 | 4 {
  if (v === 1 || v === 2 || v === 3 || v === 4) return v;
  return 3;
}
