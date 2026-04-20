// Plans screen — Free vs Pro comparison

import React from "react";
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
import { Feather } from "@expo/vector-icons";

interface FeatureRow {
  feature: string;
  free: string | boolean;
  pro: string | boolean;
}

const FEATURES: FeatureRow[] = [
  {
    feature: "Analisis por escaneo",
    free: `${FREE_LIMIT} por mes`,
    pro: "Ilimitados",
  },
  { feature: "Puntaje nutricional (1–100)", free: true, pro: true },
  { feature: "Diagnostico principal", free: true, pro: true },
  { feature: "Resumen contextual", free: true, pro: true },
  { feature: "Chips de niveles nutricionales", free: true, pro: true },
  { feature: "Historial local", free: true, pro: true },
  { feature: "Recomendacion personalizada", free: false, pro: true },
  { feature: "Frecuencia maxima recomendada", free: false, pro: true },
  { feature: "Cierre personalizado Pro", free: false, pro: true },
];

export default function PlansScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { plan, upgradeToPro, resetToPro } = usePlan();

  const topPad = Platform.OS === "web" ? Math.max(insets.top, 67) : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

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
      <Text style={[styles.title, { color: colors.foreground }]}>
        Planes
      </Text>
      <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
        Elige el plan que mejor se adapta a ti
      </Text>

      {/* Current plan indicator */}
      {plan === "pro" && (
        <View
          style={[
            styles.currentBadge,
            { backgroundColor: colors.secondary, borderColor: colors.primary },
          ]}
        >
          <Feather name="check-circle" size={16} color={colors.primary} />
          <Text style={[styles.currentText, { color: colors.primary }]}>
            Estas en el Plan Pro
          </Text>
        </View>
      )}

      {/* Plan cards */}
      <View style={styles.cards}>
        {/* Free plan */}
        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.card,
              borderColor: plan === "free" ? colors.primary : colors.border,
              borderWidth: plan === "free" ? 2 : 1,
            },
          ]}
        >
          <Text style={[styles.planName, { color: colors.foreground }]}>
            Gratis
          </Text>
          <View style={styles.priceRow}>
            <Text style={[styles.price, { color: colors.foreground }]}>
              $0
            </Text>
            <Text style={[styles.pricePer, { color: colors.mutedForeground }]}>
              /mes
            </Text>
          </View>
          <Text style={[styles.planDesc, { color: colors.mutedForeground }]}>
            Para explorar el analisis nutricional sin compromiso.
          </Text>
          {plan === "free" && (
            <View style={[styles.activePill, { backgroundColor: colors.secondary }]}>
              <Text style={[styles.activePillText, { color: colors.primary }]}>
                Plan actual
              </Text>
            </View>
          )}
        </View>

        {/* Pro plan */}
        <View
          style={[
            styles.card,
            styles.proCard,
            {
              backgroundColor: colors.primary,
              borderColor: colors.primary,
            },
          ]}
        >
          <View style={styles.popularBadge}>
            <Text style={styles.popularText}>RECOMENDADO</Text>
          </View>
          <Text style={[styles.planName, { color: colors.primaryForeground }]}>
            Pro
          </Text>
          <View style={styles.priceRow}>
            <Text style={[styles.price, { color: colors.primaryForeground }]}>
              $3.490
            </Text>
            <Text style={[styles.pricePer, { color: `${colors.primaryForeground}bb` }]}>
              {" "}CLP/mes
            </Text>
          </View>
          <Text
            style={[
              styles.planDesc,
              { color: `${colors.primaryForeground}cc` },
            ]}
          >
            Analisis ilimitados con recomendaciones personalizadas.
          </Text>
          {plan === "pro" ? (
            <View
              style={[
                styles.activePill,
                { backgroundColor: "rgba(255,255,255,0.2)" },
              ]}
            >
              <Text style={{ color: colors.primaryForeground, fontSize: 12, fontFamily: "Inter_600SemiBold" }}>
                Plan actual
              </Text>
            </View>
          ) : (
            <TouchableOpacity
              style={[
                styles.upgradeBtn,
                { backgroundColor: colors.primaryForeground },
              ]}
              onPress={upgradeToPro}
              activeOpacity={0.85}
              testID="upgrade-to-pro-btn"
            >
              <Text style={[styles.upgradeBtnText, { color: colors.primary }]}>
                Activar Pro
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Feature comparison table */}
      <View style={styles.section}>
        <Text style={[styles.tableTitle, { color: colors.foreground }]}>
          Comparacion detallada
        </Text>
        <View
          style={[
            styles.table,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          {/* Table header */}
          <View
            style={[
              styles.tableHeader,
              { borderBottomColor: colors.border },
            ]}
          >
            <Text style={[styles.tableHeaderCell, { color: colors.mutedForeground, flex: 2 }]}>
              Funcion
            </Text>
            <Text style={[styles.tableHeaderCell, { color: colors.mutedForeground }]}>
              Free
            </Text>
            <Text style={[styles.tableHeaderCell, { color: colors.primary }]}>
              Pro
            </Text>
          </View>
          {/* Table rows */}
          {FEATURES.map((row, i) => (
            <View
              key={i}
              style={[
                styles.tableRow,
                {
                  borderBottomColor: colors.border,
                  borderBottomWidth: i < FEATURES.length - 1 ? 1 : 0,
                },
              ]}
            >
              <Text
                style={[styles.featureCell, { color: colors.foreground, flex: 2 }]}
              >
                {row.feature}
              </Text>
              <Text style={[styles.valueCell, { color: colors.mutedForeground }]}>
                {renderCell(row.free, colors.levelLow, colors.destructive)}
              </Text>
              <Text style={[styles.valueCell, { color: colors.primary }]}>
                {renderCell(row.pro, colors.levelLow, colors.destructive)}
              </Text>
            </View>
          ))}
        </View>
      </View>

      {/* Reset to free (demo) */}
      {plan === "pro" && (
        <TouchableOpacity onPress={resetToPro} style={styles.resetBtn}>
          <Text style={[styles.resetText, { color: colors.mutedForeground }]}>
            Volver a Free (demo)
          </Text>
        </TouchableOpacity>
      )}
    </ScrollView>
  );
}

function renderCell(
  value: string | boolean,
  greenColor: string,
  redColor: string
): string {
  if (value === true) return "✓";
  if (value === false) return "✗";
  return value;
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { paddingHorizontal: 20 },
  title: {
    fontSize: 28,
    fontFamily: "Inter_700Bold",
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    marginBottom: 20,
  },
  currentBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 16,
  },
  currentText: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
  },
  cards: {
    gap: 12,
    marginBottom: 28,
  },
  card: {
    padding: 20,
    borderRadius: 16,
    gap: 8,
  },
  proCard: {
    position: "relative",
    paddingTop: 36,
  },
  popularBadge: {
    position: "absolute",
    top: 12,
    right: 12,
    backgroundColor: "rgba(255,255,255,0.2)",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 20,
  },
  popularText: {
    color: "#ffffff",
    fontSize: 9,
    fontFamily: "Inter_700Bold",
    letterSpacing: 0.8,
  },
  planName: {
    fontSize: 20,
    fontFamily: "Inter_700Bold",
  },
  priceRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 4,
  },
  price: {
    fontSize: 32,
    fontFamily: "Inter_700Bold",
  },
  pricePer: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
  },
  planDesc: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    lineHeight: 18,
  },
  activePill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    alignSelf: "flex-start",
    marginTop: 4,
  },
  activePillText: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
  },
  upgradeBtn: {
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: "center",
    marginTop: 4,
  },
  upgradeBtnText: {
    fontSize: 15,
    fontFamily: "Inter_700Bold",
  },
  section: { marginBottom: 24 },
  tableTitle: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
    marginBottom: 12,
  },
  table: {
    borderRadius: 12,
    borderWidth: 1,
    overflow: "hidden",
  },
  tableHeader: {
    flexDirection: "row",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  tableHeaderCell: {
    flex: 1,
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    textAlign: "center",
  },
  tableRow: {
    flexDirection: "row",
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  featureCell: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
  },
  valueCell: {
    flex: 1,
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    textAlign: "center",
  },
  resetBtn: {
    alignItems: "center",
    paddingVertical: 12,
  },
  resetText: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
  },
});
