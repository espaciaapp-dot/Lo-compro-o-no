// Result screen — full product analysis display

import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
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
import { usePlan } from "@/context/PlanContext";
import { NutrientChip } from "@/components/NutrientChip";
import { ScoreGauge } from "@/components/ScoreGauge";
import { ProductAnalysis, Verdict } from "@/types";
import { Feather } from "@expo/vector-icons";

const VERDICT_CONFIG: Record<
  Verdict,
  { label: string; icon: "check-circle" | "alert-circle" | "x-circle" }
> = {
  lo_compro: { label: "Lo compro", icon: "check-circle" },
  lo_compro_con_matiz: { label: "Lo compro con matiz", icon: "alert-circle" },
  no_lo_compro: { label: "No lo compro", icon: "x-circle" },
};

const FREQUENCY_LABEL: Record<string, string> = {
  ocasional: "Ocasional",
  moderado: "Moderado",
  frecuente: "Frecuente",
};

export default function ResultScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { plan } = usePlan();
  const params = useLocalSearchParams<{ analysisJson: string }>();

  const topPad = Platform.OS === "web" ? Math.max(insets.top, 67) : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  let analysis: ProductAnalysis | null = null;
  try {
    analysis = JSON.parse(params.analysisJson ?? "null");
  } catch {
    analysis = null;
  }

  if (!analysis) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <Text style={[styles.errorText, { color: colors.destructive }]}>
          Error al cargar el analisis.
        </Text>
        <TouchableOpacity onPress={() => router.back()}>
          <Text style={[styles.backLink, { color: colors.primary }]}>
            Volver
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  const verdict = VERDICT_CONFIG[analysis.verdict];
  const verdictColor =
    analysis.verdict === "lo_compro"
      ? colors.verdictGreen
      : analysis.verdict === "lo_compro_con_matiz"
      ? colors.verdictYellow
      : colors.verdictRed;

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={[
        styles.content,
        { paddingTop: topPad + 16, paddingBottom: bottomPad + 40 },
      ]}
      showsVerticalScrollIndicator={false}
    >
      {/* Back button */}
      <TouchableOpacity
        style={styles.backBtn}
        onPress={() => router.back()}
        testID="result-back-btn"
      >
        <Feather name="arrow-left" size={20} color={colors.foreground} />
      </TouchableOpacity>

      {/* Product header */}
      <View
        style={[
          styles.productHeader,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        {analysis.imageUrl ? (
          <Image
            source={{ uri: analysis.imageUrl }}
            style={styles.productImage}
            contentFit="contain"
          />
        ) : (
          <View
            style={[styles.productImagePlaceholder, { backgroundColor: colors.muted }]}
          >
            <Feather name="package" size={32} color={colors.mutedForeground} />
          </View>
        )}
        <View style={styles.productInfo}>
          <Text
            style={[styles.productName, { color: colors.foreground }]}
            numberOfLines={2}
          >
            {analysis.productName}
          </Text>
          <View style={styles.freqRow}>
            <Feather name="repeat" size={12} color={colors.mutedForeground} />
            <Text style={[styles.freqText, { color: colors.mutedForeground }]}>
              {FREQUENCY_LABEL[analysis.frequency]}
            </Text>
          </View>
        </View>
      </View>

      {/* Score + Verdict */}
      <View
        style={[
          styles.scoreCard,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        <ScoreGauge score={analysis.score} size={110} />
        <View style={styles.verdictContainer}>
          <View style={styles.verdictRow}>
            <Feather name={verdict.icon} size={22} color={verdictColor} />
            <Text style={[styles.verdictLabel, { color: verdictColor }]}>
              {verdict.label}
            </Text>
          </View>
          <Text style={[styles.summaryText, { color: colors.mutedForeground }]}>
            {analysis.summary}
          </Text>
        </View>
      </View>

      {/* Pro recommendation */}
      {analysis.proRecommendation ? (
        <View
          style={[
            styles.proCard,
            { backgroundColor: colors.secondary, borderColor: colors.primary },
          ]}
        >
          <View style={styles.proCardHeader}>
            <View
              style={[styles.proBadge, { backgroundColor: colors.primary }]}
            >
              <Text style={[styles.proBadgeText, { color: colors.primaryForeground }]}>
                PRO
              </Text>
            </View>
            <Text style={[styles.proCardTitle, { color: colors.primary }]}>
              Recomendacion personalizada
            </Text>
          </View>
          <Text style={[styles.proText, { color: colors.foreground }]}>
            {analysis.proRecommendation}
          </Text>
        </View>
      ) : plan === "free" ? (
        <TouchableOpacity
          style={[
            styles.proPrompt,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
          onPress={() => router.push("/(tabs)/plans")}
          activeOpacity={0.8}
          testID="upgrade-prompt"
        >
          <Feather name="lock" size={18} color={colors.primary} />
          <View style={styles.proPromptText}>
            <Text style={[styles.proPromptTitle, { color: colors.foreground }]}>
              Recomendacion personalizada
            </Text>
            <Text style={[styles.proPromptDesc, { color: colors.mutedForeground }]}>
              Activa Pro para ver frecuencia maxima y consejo exclusivo
            </Text>
          </View>
          <Feather name="chevron-right" size={16} color={colors.mutedForeground} />
        </TouchableOpacity>
      ) : null}

      {/* Nutrient chips */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
          Perfil nutricional
        </Text>
        <View style={styles.chipsGrid}>
          <NutrientChip label="Calorias" level={analysis.nutrients.calories} />
          <NutrientChip label="Azucares" level={analysis.nutrients.sugars} />
          <NutrientChip label="Sodio" level={analysis.nutrients.sodium} />
          <NutrientChip label="Grasas" level={analysis.nutrients.fat} />
          <NutrientChip
            label="Proteinas"
            level={analysis.nutrients.protein}
            inverted
          />
          <NutrientChip label="Procesamiento" level={analysis.nutrients.processing} />
        </View>
      </View>

      {/* Scan again button */}
      <TouchableOpacity
        style={[styles.scanAgainBtn, { backgroundColor: colors.primary }]}
        onPress={() => {
          router.replace("/(tabs)/scanner");
        }}
        activeOpacity={0.85}
        testID="scan-again-btn"
      >
        <Feather name="camera" size={18} color={colors.primaryForeground} />
        <Text style={[styles.scanAgainText, { color: colors.primaryForeground }]}>
          Escanear otro producto
        </Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { paddingHorizontal: 16 },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  errorText: { fontSize: 16, fontFamily: "Inter_500Medium" },
  backLink: { fontSize: 14, fontFamily: "Inter_500Medium" },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "flex-start",
    marginBottom: 12,
  },
  productHeader: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    gap: 12,
    marginBottom: 12,
  },
  productImage: {
    width: 64,
    height: 64,
    borderRadius: 8,
  },
  productImagePlaceholder: {
    width: 64,
    height: 64,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  productInfo: { flex: 1 },
  productName: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    marginBottom: 4,
  },
  freqRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  freqText: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
  },
  scoreCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 20,
    borderRadius: 14,
    borderWidth: 1,
    gap: 16,
    marginBottom: 12,
  },
  verdictContainer: { flex: 1 },
  verdictRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 8,
  },
  verdictLabel: {
    fontSize: 18,
    fontFamily: "Inter_700Bold",
  },
  summaryText: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    lineHeight: 18,
  },
  proCard: {
    padding: 16,
    borderRadius: 14,
    borderWidth: 1.5,
    marginBottom: 12,
    gap: 10,
  },
  proCardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  proBadge: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  proBadgeText: {
    fontSize: 9,
    fontFamily: "Inter_700Bold",
    letterSpacing: 0.8,
  },
  proCardTitle: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
  },
  proText: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    lineHeight: 20,
  },
  proPrompt: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    gap: 12,
    marginBottom: 12,
  },
  proPromptText: { flex: 1 },
  proPromptTitle: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
  },
  proPromptDesc: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    marginTop: 2,
  },
  section: { marginBottom: 16 },
  sectionTitle: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
    marginBottom: 12,
  },
  chipsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  scanAgainBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
    borderRadius: 14,
    gap: 8,
    marginTop: 4,
  },
  scanAgainText: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
  },
});
