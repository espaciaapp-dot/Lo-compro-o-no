// Plan context — manages Free/Pro state and usage tracking

import AsyncStorage from "@react-native-async-storage/async-storage";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { PlanType } from "@/types";

const PLAN_KEY = "@locompro:plan";
const USAGE_KEY = "@locompro:monthly_usage";

const FREE_MONTHLY_LIMIT = 3;

interface PlanContextValue {
  plan: PlanType;
  monthlyUsage: number;
  remainingFree: number;
  canAnalyze: boolean;
  /** Fecha legible en la que se renueva el contador, ej. "1 de mayo" */
  nextResetDate: string;
  upgradeToPro: () => void;
  resetToPro: () => void; // for demo purposes
  recordUsage: () => Promise<void>;
}

const PlanContext = createContext<PlanContextValue | null>(null);

export function PlanProvider({ children }: { children: React.ReactNode }) {
  const [plan, setPlan] = useState<PlanType>("free");
  const [monthlyUsage, setMonthlyUsage] = useState(0);

  useEffect(() => {
    loadFromStorage();
  }, []);

  async function loadFromStorage() {
    try {
      const [storedPlan, storedUsage] = await Promise.all([
        AsyncStorage.getItem(PLAN_KEY),
        AsyncStorage.getItem(USAGE_KEY),
      ]);
      if (storedPlan === "pro" || storedPlan === "free") {
        setPlan(storedPlan);
      }
      if (storedUsage) {
        const parsed = JSON.parse(storedUsage);
        // Reset if we're in a new month
        const now = new Date();
        if (
          parsed.month === now.getMonth() &&
          parsed.year === now.getFullYear()
        ) {
          setMonthlyUsage(parsed.count ?? 0);
        } else {
          setMonthlyUsage(0);
          await saveUsage(0);
        }
      }
    } catch {}
  }

  async function saveUsage(count: number) {
    const now = new Date();
    await AsyncStorage.setItem(
      USAGE_KEY,
      JSON.stringify({ count, month: now.getMonth(), year: now.getFullYear() })
    );
  }

  const recordUsage = useCallback(async () => {
    if (plan === "pro") return; // unlimited
    const next = monthlyUsage + 1;
    setMonthlyUsage(next);
    await saveUsage(next);
  }, [plan, monthlyUsage]);

  const upgradeToPro = useCallback(() => {
    setPlan("pro");
    AsyncStorage.setItem(PLAN_KEY, "pro");
  }, []);

  const resetToPro = useCallback(() => {
    setPlan("free");
    setMonthlyUsage(0);
    AsyncStorage.setItem(PLAN_KEY, "free");
    saveUsage(0);
  }, []);

  const remainingFree =
    plan === "pro" ? Infinity : Math.max(0, FREE_MONTHLY_LIMIT - monthlyUsage);
  const canAnalyze = plan === "pro" || remainingFree > 0;

  // Primer día del mes siguiente en formato "1 de mayo"
  const nextResetDate = (() => {
    const now = new Date();
    const first = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    return first.toLocaleDateString("es-AR", { day: "numeric", month: "long" });
  })();

  return (
    <PlanContext.Provider
      value={{
        plan,
        monthlyUsage,
        remainingFree,
        canAnalyze,
        nextResetDate,
        upgradeToPro,
        resetToPro,
        recordUsage,
      }}
    >
      {children}
    </PlanContext.Provider>
  );
}

export function usePlan(): PlanContextValue {
  const ctx = useContext(PlanContext);
  if (!ctx) throw new Error("usePlan must be used within PlanProvider");
  return ctx;
}

export const FREE_LIMIT = FREE_MONTHLY_LIMIT;
