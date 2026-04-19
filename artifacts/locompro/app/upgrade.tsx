/**
 * upgrade.tsx — pantalla de paywall cuando el usuario Free agota su límite mensual
 *
 * Muestra:
 *   • El límite alcanzado con los 3 puntos consumidos
 *   • Fecha exacta de renovación del contador
 *   • 3 beneficios clave de Pro
 *   • CTA "Activar Pro" + opción "Volver"
 */

import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import React, { useEffect, useRef } from "react";
import {
  Animated,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";
import { usePlan, FREE_LIMIT } from "@/context/PlanContext";

// ─── Beneficios de Pro ────────────────────────────────────────────────────────

const PRO_BENEFITS = [
  {
    icon: "zap" as const,
    title: "Análisis ilimitados",
    desc: "Sin tope mensual — escanea todo lo que quieras.",
  },
  {
    icon: "star" as const,
    title: "Recomendación personalizada",
    desc: "Frecuencia máxima y consejo específico para tu hábito.",
  },
  {
    icon: "shield" as const,
    title: "Detección de trampas nutricionales",
    desc: "Alertas inteligentes cuando un producto aparenta ser saludable.",
  },
];

// ─── Pantalla ─────────────────────────────────────────────────────────────────

export default function UpgradeScreen() {
  const colors  = useColors();
  const insets  = useSafeAreaInsets();
  const { plan, monthlyUsage, nextResetDate, upgradeToPro } = usePlan();

  const topPad = Platform.OS === "web" ? Math.max(insets.top, 67) : insets.top;
  const botPad = Platform.OS === "web" ? 34 : insets.bottom;

  // Si ya es Pro (p. ej. activó desde aquí), volver al inicio
  useEffect(() => {
    if (plan === "pro") {
      router.replace("/(tabs)/");
    }
  }, [plan]);

  // Animaciones de entrada
  const lockAnim    = useRef(new Animated.Value(0)).current;
  const lockScale   = useRef(new Animated.Value(0.8)).current;
  const contentAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (Platform.OS !== "web") {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    }

    // Animamos en paralelo para que el contenido sea visible rápido
    Animated.parallel([
      Animated.spring(lockScale, {
        toValue: 1,
        tension: 80,
        friction: 8,
        useNativeDriver: false,
      }),
      Animated.timing(lockAnim, {
        toValue: 1,
        duration: 250,
        useNativeDriver: false,
      }),
      Animated.timing(contentAnim, {
        toValue: 1,
        duration: 300,
        useNativeDriver: false,
      }),
    ]).start();
  }, []);

  function handleUpgrade() {
    upgradeToPro();
    // El useEffect anterior detecta plan==="pro" y navega al inicio
  }

  return (
    <View
      style={[
        styles.screen,
        {
          backgroundColor: colors.background,
          paddingTop: topPad + 12,
          paddingBottom: botPad + 24,
        },
      ]}
    >
      {/* ── Botón volver ──────────────────────────────────────────────────── */}
      <TouchableOpacity
        style={styles.backRow}
        onPress={() => router.back()}
        hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
      >
        <Feather name="x" size={20} color={colors.mutedForeground} />
      </TouchableOpacity>

      {/* ── Ícono de límite ───────────────────────────────────────────────── */}
      <Animated.View
        style={[
          styles.iconArea,
          { opacity: lockAnim, transform: [{ scale: lockScale }] },
        ]}
      >
        <View style={[styles.lockCircle, { backgroundColor: "#fee2e2" }]}>
          <Feather name="lock" size={36} color="#dc2626" />
        </View>
      </Animated.View>

      {/* ── Contenido ─────────────────────────────────────────────────────── */}
      <Animated.View
        style={[
          styles.contentArea,
          {
            opacity: contentAnim,
            transform: [
              {
                translateY: contentAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [24, 0],
                }),
              },
            ],
          },
        ]}
      >
        {/* Título */}
        <Text style={[styles.title, { color: colors.foreground }]}>
          Llegaste al límite mensual
        </Text>
        <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
          Ya usaste tus {FREE_LIMIT} análisis gratuitos de este mes.
        </Text>

        {/* Dots de uso */}
        <View style={styles.dotsRow}>
          {Array.from({ length: FREE_LIMIT }).map((_, i) => (
            <View
              key={i}
              style={[
                styles.dot,
                {
                  backgroundColor:
                    i < monthlyUsage ? "#dc2626" : colors.muted,
                  borderColor:
                    i < monthlyUsage ? "#dc2626" : colors.border,
                },
              ]}
            />
          ))}
        </View>

        {/* Fecha de renovación */}
        <View style={[styles.resetPill, { backgroundColor: colors.muted, borderColor: colors.border }]}>
          <Feather name="refresh-cw" size={12} color={colors.mutedForeground} />
          <Text style={[styles.resetText, { color: colors.mutedForeground }]}>
            Se renueva el {nextResetDate}
          </Text>
        </View>

        {/* Separador */}
        <View style={[styles.divider, { backgroundColor: colors.border }]} />

        {/* Beneficios Pro */}
        <Text style={[styles.benefitsTitle, { color: colors.foreground }]}>
          Con Pro, todo sin límites
        </Text>

        <View style={styles.benefits}>
          {PRO_BENEFITS.map((b) => (
            <View key={b.title} style={styles.benefitRow}>
              <View style={[styles.benefitIcon, { backgroundColor: colors.secondary }]}>
                <Feather name={b.icon} size={16} color={colors.primary} />
              </View>
              <View style={styles.benefitText}>
                <Text style={[styles.benefitTitle, { color: colors.foreground }]}>
                  {b.title}
                </Text>
                <Text style={[styles.benefitDesc, { color: colors.mutedForeground }]}>
                  {b.desc}
                </Text>
              </View>
            </View>
          ))}
        </View>
      </Animated.View>

      {/* ── CTAs (anclados al fondo) ──────────────────────────────────────── */}
      <View style={[styles.ctas, { paddingHorizontal: 20 }]}>
        {/* Precio */}
        <Text style={[styles.priceNote, { color: colors.mutedForeground }]}>
          Solo{" "}
          <Text style={[styles.priceHighlight, { color: colors.primary }]}>
            $2.99/mes
          </Text>
          {" "}· Cancela cuando quieras
        </Text>

        {/* Botón principal */}
        <TouchableOpacity
          style={[styles.upgradeBtn, { backgroundColor: colors.primary }]}
          onPress={handleUpgrade}
          activeOpacity={0.85}
          testID="upgrade-now-btn"
        >
          <Feather name="star" size={18} color={colors.primaryForeground} />
          <Text style={[styles.upgradeBtnText, { color: colors.primaryForeground }]}>
            Activar Pro
          </Text>
        </TouchableOpacity>

        {/* Enlace secundario */}
        <TouchableOpacity
          onPress={() => router.replace("/(tabs)/")}
          activeOpacity={0.7}
          style={styles.backLink}
        >
          <Text style={[styles.backLinkText, { color: colors.mutedForeground }]}>
            Volver al inicio · esperar hasta el {nextResetDate}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ─── Estilos ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    paddingHorizontal: 20,
  },

  backRow: {
    alignSelf: "flex-end",
    padding: 4,
    marginBottom: 8,
  },

  iconArea: {
    alignItems: "center",
    marginBottom: 28,
  },
  lockCircle: {
    width: 88,
    height: 88,
    borderRadius: 44,
    alignItems: "center",
    justifyContent: "center",
  },

  contentArea: {
    flex: 1,
  },

  title: {
    fontSize: 26,
    fontFamily: "Inter_700Bold",
    textAlign: "center",
    marginBottom: 8,
    lineHeight: 32,
  },
  subtitle: {
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    lineHeight: 22,
    marginBottom: 20,
  },

  dotsRow: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 10,
    marginBottom: 16,
  },
  dot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 2,
  },

  resetPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "center",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    marginBottom: 24,
  },
  resetText: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
  },

  divider: {
    height: 1,
    marginBottom: 20,
  },

  benefitsTitle: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
    marginBottom: 14,
  },

  benefits: {
    gap: 14,
  },
  benefitRow: {
    flexDirection: "row",
    gap: 12,
    alignItems: "flex-start",
  },
  benefitIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  benefitText: { flex: 1 },
  benefitTitle: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    marginBottom: 2,
  },
  benefitDesc: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    lineHeight: 17,
  },

  ctas: {
    gap: 12,
    paddingTop: 20,
  },
  priceNote: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
  },
  priceHighlight: {
    fontFamily: "Inter_700Bold",
    fontSize: 14,
  },
  upgradeBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 17,
    borderRadius: 16,
    gap: 8,
  },
  upgradeBtnText: {
    fontSize: 17,
    fontFamily: "Inter_700Bold",
  },
  backLink: {
    alignItems: "center",
    paddingVertical: 4,
  },
  backLinkText: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
  },
});
