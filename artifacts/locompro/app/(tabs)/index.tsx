// Home screen — app overview, quick stats, and CTA to scan

import { router } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColors } from "@/hooks/useColors";
import { usePlan, FREE_LIMIT } from "@/context/PlanContext";
import { loadHistory } from "@/utils/storage";
import { ProductAnalysis } from "@/types";
import { HistoryItem } from "@/components/HistoryItem";
import { Feather } from "@expo/vector-icons";

export default function HomeScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { plan, remainingFree, canAnalyze } = usePlan();
  const [recentHistory, setRecentHistory] = useState<ProductAnalysis[]>([]);

  useEffect(() => {
    loadHistory().then((h) => setRecentHistory(h.slice(0, 3)));
  }, []);

  const topPad =
    Platform.OS === "web" ? Math.max(insets.top, 20) : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : 0;

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={[
        styles.content,
        { paddingTop: topPad + 20, paddingBottom: bottomPad + 100 },
      ]}
      showsVerticalScrollIndicator={false}
    >
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={[styles.appName, { color: colors.primary }]}>
            Lo Compro o No
          </Text>
          <Text style={[styles.tagline, { color: colors.mutedForeground }]}>
            Tu escaner nutricional de bolsillo
          </Text>
        </View>
        <View
          style={[
            styles.planBadge,
            {
              backgroundColor:
                plan === "pro" ? colors.primary : colors.secondary,
            },
          ]}
        >
          <Text
            style={[
              styles.planText,
              {
                color:
                  plan === "pro" ? colors.primaryForeground : colors.primary,
              },
            ]}
          >
            {plan === "pro" ? "PRO" : "FREE"}
          </Text>
        </View>
      </View>

      {/* Usage indicator (free plan) */}
      {plan === "free" && (
        <View
          style={[
            styles.usageCard,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <View style={styles.usageRow}>
            <Feather name="zap" size={16} color={colors.primary} />
            <Text style={[styles.usageText, { color: colors.foreground }]}>
              {remainingFree > 0
                ? `Te quedan ${remainingFree} de ${FREE_LIMIT} analisis este mes`
                : "Alcanzaste el limite mensual gratuito"}
            </Text>
          </View>
          {remainingFree === 0 && (
            <TouchableOpacity
              onPress={() => router.push("/(tabs)/plans")}
              style={[styles.upgradeBtn, { backgroundColor: colors.primary }]}
            >
              <Text style={[styles.upgradeBtnText, { color: colors.primaryForeground }]}>
                Ver Plan Pro
              </Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* Main CTA */}
      <TouchableOpacity
        style={[styles.scanCta, { backgroundColor: canAnalyze ? colors.primary : colors.muted }]}
        onPress={() =>
          canAnalyze
            ? router.push("/(tabs)/scanner")
            : router.push("/(tabs)/plans")
        }
        activeOpacity={0.85}
        testID="scan-cta-button"
      >
        <Feather
          name="camera"
          size={32}
          color={canAnalyze ? colors.primaryForeground : colors.mutedForeground}
        />
        <Text
          style={[
            styles.scanCtaText,
            {
              color: canAnalyze
                ? colors.primaryForeground
                : colors.mutedForeground,
            },
          ]}
        >
          {canAnalyze ? "Escanear producto" : "Limite alcanzado"}
        </Text>
        <Text
          style={[
            styles.scanCtaSub,
            {
              color: canAnalyze
                ? `${colors.primaryForeground}bb`
                : colors.mutedForeground,
            },
          ]}
        >
          {canAnalyze ? "Apunta al codigo de barras" : "Actualiza a Pro"}
        </Text>
      </TouchableOpacity>

      {/* How it works */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
          Como funciona
        </Text>
        <View style={styles.steps}>
          {STEPS.map((step, i) => (
            <View
              key={i}
              style={[
                styles.step,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <View
                style={[styles.stepNum, { backgroundColor: colors.primary }]}
              >
                <Text style={[styles.stepNumText, { color: colors.primaryForeground }]}>
                  {i + 1}
                </Text>
              </View>
              <View style={styles.stepInfo}>
                <Text style={[styles.stepTitle, { color: colors.foreground }]}>
                  {step.title}
                </Text>
                <Text style={[styles.stepDesc, { color: colors.mutedForeground }]}>
                  {step.desc}
                </Text>
              </View>
            </View>
          ))}
        </View>
      </View>

      {/* Recent analyses */}
      {recentHistory.length > 0 && (
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
              Analisis recientes
            </Text>
            <TouchableOpacity onPress={() => router.push("/(tabs)/history")}>
              <Text style={[styles.seeAll, { color: colors.primary }]}>
                Ver todo
              </Text>
            </TouchableOpacity>
          </View>
          {recentHistory.map((item) => (
            <HistoryItem
              key={item.barcode}
              item={item}
              onPress={() =>
                router.push({
                  pathname: "/result",
                  params: { analysisJson: JSON.stringify(item) },
                })
              }
            />
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const STEPS = [
  {
    title: "Escanea",
    desc: "Apunta la camara al codigo de barras del producto",
  },
  {
    title: "Elige frecuencia",
    desc: "Dinos con que frecuencia lo consumiras",
  },
  {
    title: "Obtén diagnostico",
    desc: "Recibe un puntaje y recomendacion personalizada",
  },
];

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { paddingHorizontal: 16 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 20,
  },
  appName: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
  },
  tagline: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    marginTop: 2,
  },
  planBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  planText: {
    fontSize: 11,
    fontFamily: "Inter_700Bold",
    letterSpacing: 1,
  },
  usageCard: {
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 16,
    gap: 10,
  },
  usageRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  usageText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    flex: 1,
  },
  upgradeBtn: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignSelf: "flex-start",
  },
  upgradeBtnText: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
  },
  scanCta: {
    paddingVertical: 36,
    borderRadius: 20,
    alignItems: "center",
    gap: 8,
    marginBottom: 24,
  },
  scanCtaText: {
    fontSize: 20,
    fontFamily: "Inter_700Bold",
  },
  scanCtaSub: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
  },
  section: { marginBottom: 24 },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
    marginBottom: 12,
  },
  seeAll: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    marginBottom: 12,
  },
  steps: { gap: 8 },
  step: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    gap: 12,
  },
  stepNum: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  stepNumText: {
    fontSize: 13,
    fontFamily: "Inter_700Bold",
  },
  stepInfo: { flex: 1 },
  stepTitle: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
  },
  stepDesc: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    marginTop: 2,
  },
});
