// Home screen — botón principal de escaneo, acceso a historial y tarjeta Free/Pro

import { router } from "expo-router";
import React, { useCallback, useState } from "react";
import {
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useFocusEffect } from "expo-router";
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
  const { plan, monthlyUsage, remainingFree, canAnalyze } = usePlan();
  const [recentHistory, setRecentHistory] = useState<ProductAnalysis[]>([]);

  // Reload history every time the tab is focused
  useFocusEffect(
    useCallback(() => {
      loadHistory().then((h) => setRecentHistory(h.slice(0, 3)));
    }, [])
  );

  const topPad = Platform.OS === "web" ? Math.max(insets.top, 20) : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : 0;
  const usedDots = plan === "free" ? monthlyUsage : 0;

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={[
        styles.content,
        { paddingTop: topPad + 24, paddingBottom: bottomPad + 100 },
      ]}
      showsVerticalScrollIndicator={false}
    >
      {/* ── Header ───────────────────────────────────────────────────── */}
      <View style={styles.header}>
        <View>
          <Text style={[styles.appName, { color: colors.foreground }]}>
            Lo Compro{"\n"}
            <Text style={{ color: colors.primary }}>o No</Text>
          </Text>
          <Text style={[styles.tagline, { color: colors.mutedForeground }]}>
            Tu escaner nutricional de bolsillo
          </Text>
        </View>
        <TouchableOpacity
          style={[
            styles.planPill,
            {
              backgroundColor:
                plan === "pro" ? colors.primary : colors.secondary,
            },
          ]}
          onPress={() => router.push("/(tabs)/plans")}
        >
          {plan === "pro" && (
            <Feather name="star" size={11} color={colors.primaryForeground} />
          )}
          <Text
            style={[
              styles.planPillText,
              {
                color:
                  plan === "pro" ? colors.primaryForeground : colors.primary,
              },
            ]}
          >
            {plan === "pro" ? "PRO" : "GRATIS"}
          </Text>
        </TouchableOpacity>
      </View>

      {/* ── Uso mensual (plan free) ───────────────────────────────────── */}
      {plan === "free" && (
        <View
          style={[
            styles.usageBar,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <View style={styles.usageTextRow}>
            <Feather name="zap" size={13} color={colors.primary} />
            <Text style={[styles.usageLabel, { color: colors.foreground }]}>
              {remainingFree > 0
                ? `${remainingFree} análisis disponibles este mes`
                : "Límite mensual alcanzado"}
            </Text>
          </View>
          {/* Dot indicators */}
          <View style={styles.dots}>
            {Array.from({ length: FREE_LIMIT }).map((_, i) => (
              <View
                key={i}
                style={[
                  styles.dot,
                  {
                    backgroundColor:
                      i < usedDots ? colors.mutedForeground : colors.primary,
                    opacity: i < usedDots ? 0.3 : 1,
                  },
                ]}
              />
            ))}
          </View>
        </View>
      )}

      {/* ── Botón principal de escaneo ────────────────────────────────── */}
      <TouchableOpacity
        style={[
          styles.scanButton,
          {
            backgroundColor: canAnalyze ? colors.primary : colors.muted,
          },
        ]}
        onPress={() =>
          canAnalyze
            ? router.push("/(tabs)/scanner")
            : router.push("/(tabs)/plans")
        }
        activeOpacity={0.88}
        testID="scan-cta-button"
      >
        <View
          style={[
            styles.scanIconWrapper,
            {
              backgroundColor: canAnalyze
                ? "rgba(255,255,255,0.2)"
                : colors.border,
            },
          ]}
        >
          <Feather
            name="camera"
            size={36}
            color={
              canAnalyze ? colors.primaryForeground : colors.mutedForeground
            }
          />
        </View>
        <Text
          style={[
            styles.scanButtonTitle,
            {
              color: canAnalyze
                ? colors.primaryForeground
                : colors.mutedForeground,
            },
          ]}
        >
          {canAnalyze ? "Escanear producto" : "Límite alcanzado"}
        </Text>
        <Text
          style={[
            styles.scanButtonSub,
            {
              color: canAnalyze
                ? `${colors.primaryForeground}99`
                : colors.mutedForeground,
            },
          ]}
        >
          {canAnalyze
            ? "Apunta al código de barras"
            : "Actualiza a Pro para continuar"}
        </Text>
      </TouchableOpacity>

      {/* ── Acceso rápido a historial ─────────────────────────────────── */}
      <View style={styles.section}>
        <View style={styles.sectionHeaderRow}>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
            {recentHistory.length > 0 ? "Análisis recientes" : "Historial"}
          </Text>
          {recentHistory.length > 0 && (
            <TouchableOpacity
              onPress={() => router.push("/(tabs)/history")}
              style={styles.seeAllRow}
            >
              <Text style={[styles.seeAllText, { color: colors.primary }]}>
                Ver todo
              </Text>
              <Feather name="chevron-right" size={14} color={colors.primary} />
            </TouchableOpacity>
          )}
        </View>

        {recentHistory.length > 0 ? (
          recentHistory.map((item) => (
            <HistoryItem
              key={item.barcode + item.analyzedAt}
              item={item}
              onPress={() =>
                router.push({
                  pathname: "/result",
                  params: { analysisJson: JSON.stringify(item) },
                })
              }
            />
          ))
        ) : (
          /* Estado vacío del historial */
          <TouchableOpacity
            style={[
              styles.emptyHistory,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
            onPress={() => router.push("/(tabs)/history")}
            activeOpacity={0.75}
          >
            <Feather name="clock" size={20} color={colors.mutedForeground} />
            <View style={styles.emptyHistoryText}>
              <Text
                style={[styles.emptyHistoryTitle, { color: colors.foreground }]}
              >
                Sin análisis aún
              </Text>
              <Text
                style={[
                  styles.emptyHistoryDesc,
                  { color: colors.mutedForeground },
                ]}
              >
                Escanea tu primer producto para empezar
              </Text>
            </View>
            <Feather
              name="chevron-right"
              size={16}
              color={colors.mutedForeground}
            />
          </TouchableOpacity>
        )}
      </View>

      {/* ── Tarjeta Free vs Pro ───────────────────────────────────────── */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
          Planes
        </Text>
        <View
          style={[
            styles.plansCard,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          {/* Columna Free */}
          <View style={[styles.planCol, styles.planColLeft, { borderRightColor: colors.border }]}>
            <Text style={[styles.planColName, { color: colors.mutedForeground }]}>
              GRATIS
            </Text>
            {FREE_FEATURES.map((f, i) => (
              <View key={i} style={styles.featureRow}>
                <Feather
                  name={f.included ? "check" : "x"}
                  size={13}
                  color={f.included ? colors.levelLow : colors.mutedForeground}
                />
                <Text
                  style={[
                    styles.featureText,
                    {
                      color: f.included
                        ? colors.foreground
                        : colors.mutedForeground,
                    },
                  ]}
                >
                  {f.label}
                </Text>
              </View>
            ))}
          </View>

          {/* Columna Pro */}
          <View
            style={[
              styles.planCol,
              styles.planColRight,
              { backgroundColor: colors.primary },
            ]}
          >
            <View style={styles.planColProHeader}>
              <Feather name="star" size={11} color={colors.primaryForeground} />
              <Text
                style={[styles.planColName, { color: colors.primaryForeground }]}
              >
                PRO
              </Text>
            </View>
            {PRO_FEATURES.map((f, i) => (
              <View key={i} style={styles.featureRow}>
                <Feather name="check" size={13} color={colors.primaryForeground} />
                <Text
                  style={[
                    styles.featureText,
                    { color: colors.primaryForeground },
                  ]}
                >
                  {f.label}
                </Text>
              </View>
            ))}
            {plan !== "pro" && (
              <TouchableOpacity
                style={[
                  styles.upgradeInlineBtn,
                  { backgroundColor: colors.primaryForeground },
                ]}
                onPress={() => router.push("/(tabs)/plans")}
                testID="upgrade-inline-btn"
              >
                <Text
                  style={[
                    styles.upgradeInlineBtnText,
                    { color: colors.primary },
                  ]}
                >
                  Activar Pro
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>
    </ScrollView>
  );
}

// ─── Datos de la tarjeta ────────────────────────────────────────────────────

const FREE_FEATURES = [
  { label: `${FREE_LIMIT} análisis / mes`, included: true },
  { label: "Puntaje 1–100", included: true },
  { label: "Diagnóstico principal", included: true },
  { label: "Chips nutricionales", included: true },
  { label: "Recomendación personal", included: false },
  { label: "Frecuencia máxima", included: false },
];

const PRO_FEATURES = [
  { label: "Análisis ilimitados" },
  { label: "Puntaje 1–100" },
  { label: "Diagnóstico principal" },
  { label: "Chips nutricionales" },
  { label: "Recomendación personal" },
  { label: "Frecuencia máxima" },
];

// ─── Estilos ────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { paddingHorizontal: 16 },

  // Header
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    marginBottom: 20,
  },
  appName: {
    fontSize: 28,
    fontFamily: "Inter_700Bold",
    lineHeight: 34,
  },
  tagline: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    marginTop: 4,
  },
  planPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    marginTop: 4,
  },
  planPillText: {
    fontSize: 11,
    fontFamily: "Inter_700Bold",
    letterSpacing: 0.8,
  },

  // Usage bar
  usageBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 16,
    gap: 10,
  },
  usageTextRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flex: 1,
  },
  usageLabel: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
  },
  dots: {
    flexDirection: "row",
    gap: 5,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },

  // Scan button
  scanButton: {
    borderRadius: 24,
    paddingVertical: 32,
    paddingHorizontal: 20,
    alignItems: "center",
    gap: 10,
    marginBottom: 28,
  },
  scanIconWrapper: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  scanButtonTitle: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
  },
  scanButtonSub: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
  },

  // Section
  section: { marginBottom: 28 },
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
  },
  seeAllRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
  },
  seeAllText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
  },

  // Empty history
  emptyHistory: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
    gap: 12,
  },
  emptyHistoryText: { flex: 1 },
  emptyHistoryTitle: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
  },
  emptyHistoryDesc: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    marginTop: 2,
  },

  // Plans card
  plansCard: {
    borderRadius: 16,
    borderWidth: 1,
    flexDirection: "row",
    overflow: "hidden",
  },
  planCol: {
    flex: 1,
    padding: 16,
    gap: 10,
  },
  planColLeft: {
    borderRightWidth: 1,
  },
  planColRight: {
    borderTopRightRadius: 15,
    borderBottomRightRadius: 15,
  },
  planColName: {
    fontSize: 10,
    fontFamily: "Inter_700Bold",
    letterSpacing: 1,
    marginBottom: 2,
  },
  planColProHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginBottom: 2,
  },
  featureRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  featureText: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    flex: 1,
  },
  upgradeInlineBtn: {
    marginTop: 6,
    paddingVertical: 9,
    borderRadius: 10,
    alignItems: "center",
  },
  upgradeInlineBtnText: {
    fontSize: 13,
    fontFamily: "Inter_700Bold",
  },
});
