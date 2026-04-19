/**
 * frequency.tsx — pantalla intermedia entre el escáner y el resultado
 *
 * Recibe `barcode` como parámetro de ruta.
 * Mientras el usuario elige frecuencia, hace el fetch del producto en segundo
 * plano para que al presionar "Analizar" el resultado sea inmediato.
 */

import * as Haptics from "expo-haptics";
import { router, useLocalSearchParams } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColors } from "@/hooks/useColors";
import { usePlan } from "@/context/PlanContext";
import { fetchProduct } from "@/services/openFoodFacts";
import { scoreProduct } from "@/utils/scoreProduct";
import { saveToHistory } from "@/utils/storage";
import { ConsumptionFrequency, NormalizedProduct } from "@/types";
import { Feather } from "@expo/vector-icons";

// ─── Datos de las tarjetas de frecuencia ─────────────────────────────────────

type FrequencyOption = {
  value: ConsumptionFrequency;
  label: string;
  desc: string;
  icon: "coffee" | "repeat" | "trending-up";
  color: string;        // accent específico de cada opción
  bgLight: string;
};

const OPTIONS: FrequencyOption[] = [
  {
    value: "ocasional",
    label: "Ocasional",
    desc: "1–2 veces por semana o menos",
    icon: "coffee",
    color: "#16a34a",
    bgLight: "#dcfce7",
  },
  {
    value: "moderado",
    label: "Moderado",
    desc: "3–4 veces por semana",
    icon: "repeat",
    color: "#d97706",
    bgLight: "#fef3c7",
  },
  {
    value: "frecuente",
    label: "Frecuente",
    desc: "Casi todos los días",
    icon: "trending-up",
    color: "#dc2626",
    bgLight: "#fee2e2",
  },
];

// ─── Componente ───────────────────────────────────────────────────────────────

export default function FrequencyScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { plan, canAnalyze, recordUsage } = usePlan();

  // barcode viene como string desde los params de ruta
  const { barcode } = useLocalSearchParams<{ barcode: string }>();

  const [selected, setSelected] = useState<ConsumptionFrequency>("moderado");
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Si el usuario llegó al límite antes de entrar a esta pantalla, redirigir
  useEffect(() => {
    if (!canAnalyze) {
      router.replace("/upgrade");
    }
  }, [canAnalyze]);

  // Fetch en segundo plano
  const productRef = useRef<NormalizedProduct | null>(null);
  const fetchingRef = useRef(false);

  // Animaciones de entrada para las tarjetas
  const cardAnims = useRef(OPTIONS.map(() => new Animated.Value(0))).current;

  useEffect(() => {
    // Animar entrada escalonada de tarjetas
    Animated.stagger(
      80,
      cardAnims.map((anim) =>
        Animated.spring(anim, {
          toValue: 1,
          tension: 60,
          friction: 8,
          useNativeDriver: true,
        })
      )
    ).start();

    // Fetch del producto en background (sin bloquear la UI)
    if (barcode && !fetchingRef.current) {
      fetchingRef.current = true;
      fetchProduct(barcode)
        .then((p) => {
          productRef.current = p;
        })
        .catch(() => {
          // silencioso — se reintentará al analizar
        });
    }
  }, [barcode]);

  // Guardar la última selección con una animación de "rebote" en la tarjeta
  const selectionAnim = useRef(new Animated.Value(1)).current;

  function selectOption(value: ConsumptionFrequency) {
    if (Platform.OS !== "web") {
      Haptics.selectionAsync();
    }
    setSelected(value);
    // Pequeño rebote al seleccionar
    Animated.sequence([
      Animated.timing(selectionAnim, {
        toValue: 0.97,
        duration: 80,
        useNativeDriver: true,
      }),
      Animated.spring(selectionAnim, {
        toValue: 1,
        tension: 120,
        friction: 6,
        useNativeDriver: true,
      }),
    ]).start();
  }

  async function handleAnalyze() {
    if (!barcode || analyzing) return;

    // Doble verificación — por si el límite cambió entre el montaje y el tap
    if (!canAnalyze) {
      router.replace("/upgrade");
      return;
    }

    setAnalyzing(true);
    setError(null);

    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }

    try {
      // Usar producto del cache o hacer fetch ahora
      const product =
        productRef.current ?? (await fetchProduct(barcode));

      const analysis = scoreProduct(product, selected, plan === "pro");
      await saveToHistory(analysis);
      await recordUsage();

      router.replace({
        pathname: "/result",
        params: { analysisJson: JSON.stringify(analysis) },
      });
    } catch {
      setError(
        "No se pudo analizar el producto. Verifica tu conexión e intenta de nuevo."
      );
      setAnalyzing(false);
    }
  }

  const topPad = Platform.OS === "web" ? Math.max(insets.top, 20) : insets.top;
  const botPad = Platform.OS === "web" ? 34 : insets.bottom;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.inner,
          { paddingTop: topPad + 20, paddingBottom: botPad + 24 },
        ]}
      >
        {/* ── Botón volver ───────────────────────────────────────────── */}
        <TouchableOpacity
          style={styles.backRow}
          onPress={() => router.back()}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Feather name="arrow-left" size={18} color={colors.mutedForeground} />
          <Text style={[styles.backText, { color: colors.mutedForeground }]}>
            Volver al escáner
          </Text>
        </TouchableOpacity>

        {/* ── Código escaneado ───────────────────────────────────────── */}
        {barcode ? (
          <View
            style={[
              styles.barcodePill,
              { backgroundColor: colors.secondary, borderColor: colors.border },
            ]}
          >
            <Feather name="hash" size={13} color={colors.primary} />
            <Text style={[styles.barcodeText, { color: colors.primary }]}>
              {barcode}
            </Text>
          </View>
        ) : null}

        {/* ── Encabezado ─────────────────────────────────────────────── */}
        <View style={styles.header}>
          <Text style={[styles.title, { color: colors.foreground }]}>
            ¿Con qué frecuencia{"\n"}lo consumirás?
          </Text>
          <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
            Esto ajusta el análisis a tu hábito real. El mismo producto puede
            ser aceptable o problemático dependiendo de la frecuencia.
          </Text>
        </View>

        {/* ── Tarjetas de frecuencia ─────────────────────────────────── */}
        <View style={styles.cards}>
          {OPTIONS.map((opt, i) => {
            const isSelected = selected === opt.value;

            return (
              <Animated.View
                key={opt.value}
                style={{
                  opacity: cardAnims[i],
                  transform: [
                    {
                      translateY: cardAnims[i].interpolate({
                        inputRange: [0, 1],
                        outputRange: [24, 0],
                      }),
                    },
                    ...(isSelected ? [{ scale: selectionAnim }] : []),
                  ],
                }}
              >
                <TouchableOpacity
                  style={[
                    styles.card,
                    {
                      backgroundColor: isSelected
                        ? opt.bgLight
                        : colors.card,
                      borderColor: isSelected ? opt.color : colors.border,
                      borderWidth: isSelected ? 2 : 1,
                    },
                  ]}
                  onPress={() => selectOption(opt.value)}
                  activeOpacity={0.8}
                  testID={`freq-${opt.value}`}
                >
                  {/* Icono */}
                  <View
                    style={[
                      styles.iconBox,
                      {
                        backgroundColor: isSelected
                          ? opt.color
                          : colors.muted,
                      },
                    ]}
                  >
                    <Feather
                      name={opt.icon}
                      size={20}
                      color={isSelected ? "#fff" : colors.mutedForeground}
                    />
                  </View>

                  {/* Texto */}
                  <View style={styles.cardText}>
                    <Text
                      style={[
                        styles.cardLabel,
                        { color: isSelected ? opt.color : colors.foreground },
                      ]}
                    >
                      {opt.label}
                    </Text>
                    <Text
                      style={[
                        styles.cardDesc,
                        { color: colors.mutedForeground },
                      ]}
                    >
                      {opt.desc}
                    </Text>
                  </View>

                  {/* Check */}
                  {isSelected && (
                    <View
                      style={[
                        styles.checkCircle,
                        { backgroundColor: opt.color },
                      ]}
                    >
                      <Feather name="check" size={13} color="#fff" />
                    </View>
                  )}
                </TouchableOpacity>
              </Animated.View>
            );
          })}
        </View>

        {/* ── Error ──────────────────────────────────────────────────── */}
        {error && (
          <View
            style={[
              styles.errorBanner,
              { backgroundColor: "#fee2e2" },
            ]}
          >
            <Feather name="alert-circle" size={14} color="#dc2626" />
            <Text style={[styles.errorText, { color: "#dc2626" }]}>
              {error}
            </Text>
          </View>
        )}

        {/* ── Botón analizar ─────────────────────────────────────────── */}
        <TouchableOpacity
          style={[
            styles.analyzeBtn,
            { backgroundColor: analyzing ? colors.muted : colors.primary },
          ]}
          onPress={handleAnalyze}
          disabled={analyzing}
          activeOpacity={0.88}
          testID="analyze-btn"
        >
          {analyzing ? (
            <>
              <ActivityIndicator size="small" color={colors.mutedForeground} />
              <Text
                style={[styles.analyzeBtnText, { color: colors.mutedForeground }]}
              >
                Analizando...
              </Text>
            </>
          ) : (
            <>
              <Feather
                name="zap"
                size={18}
                color={colors.primaryForeground}
              />
              <Text
                style={[
                  styles.analyzeBtnText,
                  { color: colors.primaryForeground },
                ]}
              >
                Analizar producto
              </Text>
            </>
          )}
        </TouchableOpacity>

        {/* ── Nota sobre el plan ─────────────────────────────────────── */}
        {plan === "free" && (
          <Text style={[styles.planNote, { color: colors.mutedForeground }]}>
            Plan gratuito — el análisis no incluye recomendación personalizada
          </Text>
        )}
      </View>
    </View>
  );
}

// ─── Estilos ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  screen: { flex: 1 },
  inner: {
    flex: 1,
    paddingHorizontal: 20,
  },

  // Volver
  backRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    marginBottom: 16,
  },
  backText: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
  },

  // Pill de barcode
  barcodePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    alignSelf: "flex-start",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    borderWidth: 1,
    marginBottom: 20,
  },
  barcodeText: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    letterSpacing: 0.5,
  },

  // Encabezado
  header: { marginBottom: 28 },
  title: {
    fontSize: 26,
    fontFamily: "Inter_700Bold",
    lineHeight: 34,
    marginBottom: 10,
  },
  subtitle: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    lineHeight: 20,
  },

  // Tarjetas
  cards: { gap: 12, marginBottom: 24 },
  card: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    borderRadius: 16,
    gap: 14,
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  cardText: { flex: 1 },
  cardLabel: {
    fontSize: 17,
    fontFamily: "Inter_700Bold",
    marginBottom: 2,
  },
  cardDesc: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
  },
  checkCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },

  // Error
  errorBanner: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    padding: 12,
    borderRadius: 10,
    marginBottom: 16,
  },
  errorText: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    flex: 1,
    lineHeight: 18,
  },

  // Botón
  analyzeBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
    borderRadius: 16,
    gap: 8,
    marginBottom: 12,
  },
  analyzeBtnText: {
    fontSize: 17,
    fontFamily: "Inter_700Bold",
  },

  // Nota plan
  planNote: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
  },
});
