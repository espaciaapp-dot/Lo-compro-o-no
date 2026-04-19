// Open Food Facts API client with mock data fallback

import { RawProduct } from "@/types";

const OFF_BASE = "https://world.openfoodfacts.org/api/v0/product";

/** Fetch product by barcode from Open Food Facts */
export async function fetchProduct(barcode: string): Promise<RawProduct> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);

    const res = await fetch(`${OFF_BASE}/${barcode}.json`, {
      signal: controller.signal,
      headers: { "User-Agent": "LoComproONo/1.0 (contact@locompro.app)" },
    });
    clearTimeout(timeout);

    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const data = await res.json();

    if (data.status !== 1 || !data.product) {
      // Product not found — return mock
      return getMockProduct(barcode);
    }

    return data as RawProduct;
  } catch (err) {
    // Network error or timeout — use mock data
    return getMockProduct(barcode);
  }
}

/** Mock product data for demo / offline fallback */
function getMockProduct(barcode: string): RawProduct {
  const mocks: RawProduct[] = [
    {
      code: barcode,
      status: 1,
      product: {
        product_name: "Galletas de Avena y Miel",
        image_front_url: undefined,
        nutriments: {
          "energy-kcal_100g": 420,
          sugars_100g: 18,
          sodium_100g: 0.35,
          "saturated-fat_100g": 3.5,
          fat_100g: 12,
          proteins_100g: 7,
        },
        ingredients_text:
          "harina de trigo, avena, azúcar, aceite vegetal, miel, sal, bicarbonato",
        nova_group: 3,
        categories_tags: ["en:snacks", "en:sweet-snacks"],
      },
    },
    {
      code: barcode,
      status: 1,
      product: {
        product_name: "Jugo de Naranja con Vitaminas",
        image_front_url: undefined,
        nutriments: {
          "energy-kcal_100g": 45,
          sugars_100g: 9,
          sodium_100g: 0.01,
          "saturated-fat_100g": 0,
          fat_100g: 0,
          proteins_100g: 0.7,
        },
        ingredients_text:
          "jugo de naranja reconstituido, vitamina C, vitamina D, acidulante ácido cítrico",
        nova_group: 2,
        categories_tags: ["en:beverages", "en:juices-and-nectars"],
      },
    },
    {
      code: barcode,
      status: 1,
      product: {
        product_name: "Yogur Griego Natural",
        image_front_url: undefined,
        nutriments: {
          "energy-kcal_100g": 97,
          sugars_100g: 4,
          sodium_100g: 0.05,
          "saturated-fat_100g": 1.5,
          fat_100g: 3,
          proteins_100g: 10,
        },
        ingredients_text: "leche desnatada, leche entera, fermentos lácticos",
        nova_group: 1,
        categories_tags: ["en:dairy", "en:yogurts"],
      },
    },
  ];

  // Cycle through mocks based on last digit of barcode for variety
  const lastDigit = parseInt(barcode.slice(-1)) || 0;
  return mocks[lastDigit % mocks.length];
}
