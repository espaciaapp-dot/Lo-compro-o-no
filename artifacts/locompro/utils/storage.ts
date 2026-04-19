// Local storage helpers for analysis history using AsyncStorage

import AsyncStorage from "@react-native-async-storage/async-storage";
import { ProductAnalysis } from "@/types";

const HISTORY_KEY = "@locompro:history";
const MAX_HISTORY = 50; // keep last 50 analyses

/** Load all history items, sorted newest first */
export async function loadHistory(): Promise<ProductAnalysis[]> {
  try {
    const raw = await AsyncStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed as ProductAnalysis[];
  } catch {
    return [];
  }
}

/** Save a new analysis to history (prepend, deduplicate by barcode, trim to max) */
export async function saveToHistory(analysis: ProductAnalysis): Promise<void> {
  try {
    const current = await loadHistory();
    // Remove existing entry for same barcode
    const filtered = current.filter((a) => a.barcode !== analysis.barcode);
    // Prepend new entry
    const updated = [analysis, ...filtered].slice(0, MAX_HISTORY);
    await AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
  } catch {
    // Fail silently — history is non-critical
  }
}

/** Clear all history */
export async function clearHistory(): Promise<void> {
  await AsyncStorage.removeItem(HISTORY_KEY);
}

/** Remove a single item from history by barcode */
export async function removeFromHistory(barcode: string): Promise<void> {
  try {
    const current = await loadHistory();
    const updated = current.filter((a) => a.barcode !== barcode);
    await AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
  } catch {}
}
