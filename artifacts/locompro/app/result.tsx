/**
 * result.tsx — pantalla de resultado del análisis nutricional
 *
 * Secciones:
 *   1. Header del producto (imagen + nombre + frecuencia)
 *   2. Hero de veredicto (puntaje + veredicto + resumen)
 *   3. Grid de nutrientes 3×2 (chips tipo tarjeta)
 *   4. Sección Pro / CTA de upgrade
 *   5. Botón "Escanear otro"
 */

import { Image } from "expo-image";
import * as Haptics from "expo-haptics";
import { router, useLocalSearchParams } from "expo-router";
import React, { useEffect, useRef } from "react";
import {
  Animated,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";
import { usePlan } from "@/context/PlanContext";
import { NutrientChip } from "@/components/NutrientChip";
import { ScoreGauge } from "@/components/ScoreGauge";
import { ProductAnalysis, Verdict } from "@/types";

// ─── Configuración de veredictos ──────────────────────────────────────────────

const VERDICT_CONFIG: Record<
  Verdict,
  {
    label: string;
    sublabel: string;
    icon: "check-circle" | "alert-circle" | "x-circle";
  }
> = {
  lo_compro: {
    label: "Lo compro",
    sublabel: "Este producto es una buena elección",
    icon: "check-circle",
  },
  lo_compro_con_matiz: {
    label: "Lo compro con matiz",
    sublabel: "Puede consumirse con moderación",
    icon: "alert-circle",
  },
  no_lo_compro: {
    label: "No lo compro",
    sublabel: "Hay mejores alternativas disponibles",
    icon: "x-circle",
  },
};

const FREQUENCY_LABEL: Record<string, string> = {
  ocasional: "Ocasional",
  moderado:  "Moderado",
  frecuente: "Frecuente",
};

// ─── Formateo de valores numéricos para chips ─────────────────────────────────

function fmt(value: number | undefined, unit: string, decimals = 0): string | undefined {
  if (value === undefined || value === null) return undefined;
  const rounded = decimals > 0 ? value.toFixed(decimals) : Math.round(value).toString();
  return `${rounded} ${unit}`;
}

function fmtNova(nova: 1 | 2 | 3 | 4 | undefined): string | undefined {
  if (!nova) return undefined;
  return `NOVA ${nova}`;
}

// ─── Pantalla ─────────────────────────────────────────────────────────────────

export default function ResultScreen() {
  const colors  = useColors();
  const insets  = useSafeAreaInsets();
  const { plan } = usePlan();
  const params  = useLocalSearchParams<{ analysisJson: string }>();

  const topPad = Platform.OS === "web" ? Math.max(insets.top, 67) : insets.top;
  const botPad = Platform.OS === "web" ? 34 : insets.bottom;

  // ── Animaciones de entrada ────────────────────────────────────────────────
  const heroAnim   = useRef(new Animated.Value(0)).current;
  const chipsAnim  = useRef(new Animated.Value(0)).current;
  const proAnim    = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.stagger(120, [
      Animated.spring(heroAnim,  { toValue: 1, tension: 55, friction: 8, useNativeDriver: true }),
      Animated.spring(chipsAnim, { toValue: 1, tension: 55, friction: 8, useNativeDriver: true }),
      Animated.spring(proAnim,   { toValue: 1, tension: 55, friction: 8, useNativeDriver: true }),
    ]).start();

    if (Platform.OS !== "web") {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
  }, []);

  // ── Parseo del análisis ────────────────────────────────────────────────────
  let analysis: ProductAnalysis | null = null;
  try {
    analysis = JSON.parse(params.analysisJson ?? "null");
  } catch {
    analysis = null;
  }

  if (!analysis) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <Feather name="alert-circle" size={40} color={colors.destructive} />
        <Text style={[styles.errorTitle, { color: colors.foreground }]}>
          Error al cargar el análisis
        </Text>
        <TouchableOpacity
          style={[styles.backBtnFallback, { backgroundColor: colors.primary }]}
          onPress={() => router.back()}
        >
          <Text style={[styles.backBtnText, { color: colors.primaryForeground }]}>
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
      style={[styles.scroll, { backgroundColor: colors.background }]}
      contentContainerStyle={[
        styles.content,
        { paddingTop: topPad + 8, paddingBottom: botPad + 40 },
      ]}
      showsVerticalScrollIndicator={false}
    >
      {/* ── Botón volver ────────────────────────────────────────────────────── */}
      <TouchableOpacity
        style={styles.backRow}
        onPress={() => router.back()}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        testID="result-back-btn"
      >
        <Feather name="arrow-left" size={18} color={colors.mutedForeground} />
        <Text style={[styles.backText, { color: colors.mutedForeground }]}>
          Nuevo análisis
        </Text>
      </TouchableOpacity>

      {/* ── Header del producto ─────────────────────────────────────────────── */}
      <View style={[styles.productCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
        {/* Imagen */}
        {analysis.imageUrl ? (
          <Image
            source={{ uri: analysis.imageUrl }}
            style={styles.productImage}
            contentFit="contain"
          />
        ) : (
          <View style={[styles.productImagePlaceholder, { backgroundColor: colors.muted }]}>
            <Feather name="package" size={36} color={colors.mutedForeground} />
          </View>
        )}

        {/* Info */}
        <View style={styles.productMeta}>
          <Text style={[styles.productName, { color: colors.foreground }]} numberOfLines={3}>
            {analysis.productName}
          </Text>
          <View style={styles.metaRow}>
            <View style={[styles.freqPill, { backgroundColor: colors.muted }]}>
              <Feather name="repeat" size={11} color={colors.mutedForeground} />
              <Text style={[styles.freqText, { color: colors.mutedForeground }]}>
                {FREQUENCY_LABEL[analysis.frequency]}
              </Text>
            </View>
          </View>
        </View>
      </View>

      {/* ── Hero: puntaje + veredicto ────────────────────────────────────────── */}
      <Animated.View
        style={[
          styles.heroCard,
          {
            backgroundColor: verdictColor + "12",
            borderColor: verdictColor + "35",
            opacity: heroAnim,
            transform: [
              {
                translateY: heroAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [20, 0],
                }),
              },
            ],
          },
        ]}
      >
        {/* Puntaje central */}
        <View style={styles.heroScoreRow}>
          <ScoreGauge score={analysis.score} size={130} />

          <View style={styles.heroVerdictBlock}>
            {/* Etiqueta veredicto */}
            <View style={styles.verdictIconRow}>
              <Feather name={verdict.icon} size={22} color={verdictColor} />
              <Text style={[styles.verdictLabel, { color: verdictColor }]}>
                {verdict.label}
              </Text>
            </View>
            {/* Sublabel */}
            <Text style={[styles.verdictSub, { color: verdictColor + "bb" }]}>
              {verdict.sublabel}
            </Text>
          </View>
        </View>

        {/* Separador */}
        <View style={[styles.heroDivider, { backgroundColor: verdictColor + "25" }]} />

        {/* Resumen */}
        <Text style={[styles.summaryText, { color: colors.foreground }]}>
          {analysis.summary}
        </Text>
      </Animated.View>

      {/* ── Grid de nutrientes ───────────────────────────────────────────────── */}
      <Animated.View
        style={[
          styles.section,
          {
            opacity: chipsAnim,
            transform: [
              {
                translateY: chipsAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [16, 0],
                }),
              },
            ],
          },
        ]}
      >
        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
          Perfil nutricional
        </Text>

        {/* Fila 1: calorías, azúcares, sodio */}
        <View style={styles.chipsRow}>
          <NutrientChip
            label="Calorías"
            level={analysis.nutrients.calories}
            value={fmt(analysis.nutrientValues?.calories, "kcal")}
            variant="card"
          />
          <NutrientChip
            label="Azúcares"
            level={analysis.nutrients.sugars}
            value={fmt(analysis.nutrientValues?.sugars, "g")}
            variant="card"
          />
          <NutrientChip
            label="Sodio"
            level={analysis.nutrients.sodium}
            value={fmt(analysis.nutrientValues?.sodium, "g", 2)}
            variant="card"
          />
        </View>

        {/* Fila 2: grasas, proteínas, procesamiento */}
        <View style={styles.chipsRow}>
          <NutrientChip
            label="Grasas"
            level={analysis.nutrients.fat}
            value={fmt(analysis.nutrientValues?.saturatedFat, "g sat.")}
            variant="card"
          />
          <NutrientChip
            label="Proteínas"
            level={analysis.nutrients.protein}
            value={fmt(analysis.nutrientValues?.proteins, "g")}
            variant="card"
            inverted
          />
          <NutrientChip
            label="Procesamiento"
            level={analysis.nutrients.processing}
            value={fmtNova(analysis.novaGroup)}
            variant="card"
          />
        </View>
      </Animated.View>

      {/* ── Sección Pro / Free ───────────────────────────────────────────────── */}
      <Animated.View
        style={{
          opacity: proAnim,
          transform: [
            {
              translateY: proAnim.interpolate({
                inputRange: [0, 1],
                outputRange: [16, 0],
              }),
            },
          ],
        }}
      >
        {analysis.proRecommendation ? (
          // ── Usuario Pro: tarjeta con recomendación ──────────────────────────
          <View
            style={[
              styles.proCard,
              { backgroundColor: colors.secondary, borderColor: colors.primary + "50" },
            ]}
          >
            <View style={styles.proCardHeader}>
              <View style={[styles.proBadge, { backgroundColor: colors.primary }]}>
                <Feather name="star" size={9} color={colors.primaryForeground} />
                <Text style={[styles.proBadgeText, { color: colors.primaryForeground }]}>
                  PRO
                </Text>
              </View>
              <Text style={[styles.proCardTitle, { color: colors.primary }]}>
                Recomendación personalizada
              </Text>
            </View>
            <Text style={[styles.proText, { color: colors.foreground }]}>
              {analysis.proRecommendation}
            </Text>
          </View>
        ) : (
          // ── Plan Free: tarjeta bloqueada con CTA ────────────────────────────
          <View
            style={[
              styles.lockedCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            {/* Contenido difuminado */}
            <View style={styles.lockedContent} pointerEvents="none">
              <Text style={[styles.lockedFakeTitle, { color: colors.mutedForeground }]}>
                Recomendación personalizada
              </Text>
              <Text style={[styles.lockedFakeText, { color: colors.mutedForeground + "80" }]}>
                ████████████ ██████ ████ ██████ ███████████ {"\n"}
                ████████ ██ ████████ ██████ ███
              </Text>
            </View>

            {/* Overlay de bloqueo */}
            <View
              style={[
                styles.lockedOverlay,
                { backgroundColor: colors.card + "e8" },
              ]}
            >
              <View
                style={[
                  styles.lockIconBox,
                  { backgroundColor: colors.muted },
                ]}
              >
                <Feather name="lock" size={20} color={colors.mutedForeground} />
              </View>

              <View style={styles.lockedTextBlock}>
                <Text style={[styles.lockedTitle, { color: colors.foreground }]}>
                  Recomendación Pro
                </Text>
                <Text style={[styles.lockedDesc, { color: colors.mutedForeground }]}>
                  Frecuencia máxima recomendada, consejo personalizado y alternativas más saludables.
                </Text>
              </View>

              <TouchableOpacity
                style={[styles.upgradeBtn, { backgroundColor: colors.primary }]}
                onPress={() => router.push("/(tabs)/plans")}
                activeOpacity={0.85}
                testID="upgrade-prompt"
              >
                <Feather name="star" size={14} color={colors.primaryForeground} />
                <Text style={[styles.upgradeBtnText, { color: colors.primaryForeground }]}>
                  Activar Pro
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </Animated.View>

      {/* ── Metadatos ─────────────────────────────────────────────────────────── */}
      <View style={styles.metaFooter}>
        <Feather name="clock" size={11} color={colors.mutedForeground} />
        <Text style={[styles.metaDate, { color: colors.mutedForeground }]}>
          Analizado el{" "}
          {new Date(analysis.analyzedAt).toLocaleDateString("es-AR", {
            day: "numeric",
            month: "short",
            year: "numeric",
          })}
        </Text>
        {analysis.dataQuality.source === "mock" && (
          <View style={[styles.mockPill, { backgroundColor: colors.muted }]}>
            <Text style={[styles.mockPillText, { color: colors.mutedForeground }]}>
              Demo
            </Text>
          </View>
        )}
      </View>

      {/* ── Escanear otro producto ───────────────────────────────────────────── */}
      <TouchableOpacity
        style={[styles.scanAgainBtn, { backgroundColor: colors.primary }]}
        onPress={() => router.replace("/(tabs)/scanner")}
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

// ─── Estilos ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  scroll:   { flex: 1 },
  content:  { paddingHorizontal: 16 },

  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
    paddingHorizontal: 32,
  },
  errorTitle: {
    fontSize: 17,
    fontFamily: "Inter_600SemiBold",
    textAlign: "center",
  },
  backBtnFallback: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
  },
  backBtnText: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
  },

  // ── Nav ──────────────────────────────────────────────────────────────────
  backRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    marginBottom: 14,
  },
  backText: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
  },

  // ── Producto ─────────────────────────────────────────────────────────────
  productCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 12,
  },
  productImage: {
    width: 72,
    height: 72,
    borderRadius: 10,
  },
  productImagePlaceholder: {
    width: 72,
    height: 72,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  productMeta: { flex: 1 },
  productName: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
    lineHeight: 22,
    marginBottom: 8,
  },
  metaRow: {
    flexDirection: "row",
    gap: 8,
    flexWrap: "wrap",
  },
  freqPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  freqText: {
    fontSize: 11,
    fontFamily: "Inter_500Medium",
  },

  // ── Hero ──────────────────────────────────────────────────────────────────
  heroCard: {
    padding: 20,
    borderRadius: 20,
    borderWidth: 1.5,
    marginBottom: 16,
  },
  heroScoreRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    marginBottom: 16,
  },
  heroVerdictBlock: {
    flex: 1,
    gap: 6,
  },
  verdictIconRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap",
  },
  verdictLabel: {
    fontSize: 20,
    fontFamily: "Inter_700Bold",
    flexShrink: 1,
  },
  verdictSub: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    lineHeight: 16,
  },
  heroDivider: {
    height: 1,
    marginBottom: 14,
  },
  summaryText: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    lineHeight: 20,
  },

  // ── Chips ────────────────────────────────────────────────────────────────
  section: {
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
    marginBottom: 12,
  },
  chipsRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 8,
  },

  // ── Pro card ─────────────────────────────────────────────────────────────
  proCard: {
    padding: 16,
    borderRadius: 16,
    borderWidth: 1.5,
    gap: 12,
    marginBottom: 12,
  },
  proCardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  proBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  proBadgeText: {
    fontSize: 10,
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
    lineHeight: 21,
  },

  // ── Locked card (Free) ────────────────────────────────────────────────────
  lockedCard: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: "hidden",
    marginBottom: 12,
    minHeight: 130,
  },
  lockedContent: {
    padding: 16,
    gap: 8,
  },
  lockedFakeTitle: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
  },
  lockedFakeText: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    lineHeight: 20,
  },
  lockedOverlay: {
    ...StyleSheet.absoluteFillObject,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  lockIconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  lockedTextBlock: {
    flex: 1,
    gap: 3,
  },
  lockedTitle: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
  },
  lockedDesc: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    lineHeight: 17,
  },
  upgradeBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    flexShrink: 0,
  },
  upgradeBtnText: {
    fontSize: 12,
    fontFamily: "Inter_700Bold",
  },

  // ── Footer ────────────────────────────────────────────────────────────────
  metaFooter: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 16,
    marginTop: 4,
  },
  metaDate: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    flex: 1,
  },
  mockPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  mockPillText: {
    fontSize: 10,
    fontFamily: "Inter_500Medium",
  },

  // ── CTA ──────────────────────────────────────────────────────────────────
  scanAgainBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
    borderRadius: 16,
    gap: 8,
  },
  scanAgainText: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
  },
});
