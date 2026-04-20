/**
 * NutrientChip — muestra un nutriente como tarjeta o pill.
 *
 * variant="pill"  → chip horizontal compacto (uso heredado)
 * variant="card"  → tarjeta vertical cuadrada para el grid de resultado
 */

import { Feather } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { useColors } from "@/hooks/useColors";
import { NutrientLevel } from "@/types";

// Iconos por nutriente (nombre del icono Feather)
const NUTRIENT_ICONS: Record<string, keyof typeof Feather.glyphMap> = {
  Calorías:      "zap",
  Azúcares:      "droplet",
  Sodio:         "activity",
  Grasas:        "layers",
  Proteínas:     "shield",
  Procesamiento: "cpu",
};

interface NutrientChipProps {
  label: string;
  level: NutrientLevel;
  /** Valor numérico formateado para mostrar debajo del nombre (ej: "23 g", "150 kcal") */
  value?: string;
  /** Si true, "alto" es bueno (proteínas) — invierte el color de riesgo */
  inverted?: boolean;
  variant?: "pill" | "card";
}

export function NutrientChip({
  label,
  level,
  value,
  inverted = false,
  variant = "pill",
}: NutrientChipProps) {
  const colors = useColors();

  // El campo `level` ya viene en términos de RIESGO desde scoreProduct
  // (getLevel con invert=true lo convierte antes de guardarlo en NutrientProfile).
  // "bajo" = bajo riesgo = BUENO. No reinvertir el color aquí.
  const riskLevel: NutrientLevel = level;

  // Color del nivel
  const palette = {
    bajo:  { bg: colors.levelLowBg,  fg: colors.levelLow  },
    medio: { bg: colors.levelMidBg,  fg: colors.levelMid  },
    alto:  { bg: colors.levelHighBg, fg: colors.levelHigh },
  }[riskLevel];

  const LEVEL_LABEL: Record<NutrientLevel, string> = {
    bajo:  "Bajo",
    medio: "Medio",
    alto:  "Alto",
  };

  // Para proteínas (inverted=true) la etiqueta visible describe CONTENIDO,
  // no riesgo: "bajo" riesgo = "alto" contenido de proteína.
  const displayLevel: NutrientLevel = inverted
    ? level === "bajo"  ? "alto"
    : level === "alto"  ? "bajo"
    : "medio"
    : level;

  const icon = NUTRIENT_ICONS[label] ?? "info";

  if (variant === "card") {
    return (
      <View style={[cardStyles.container, { backgroundColor: palette.bg }]}>
        {/* Ícono */}
        <View style={[cardStyles.iconBox, { backgroundColor: palette.fg + "22" }]}>
          <Feather name={icon} size={16} color={palette.fg} />
        </View>

        {/* Nombre del nutriente */}
        <Text style={[cardStyles.label, { color: palette.fg }]} numberOfLines={1}>
          {label}
        </Text>

        {/* Valor numérico (si está disponible) */}
        {value ? (
          <Text style={[cardStyles.value, { color: palette.fg + "cc" }]} numberOfLines={1}>
            {value}
          </Text>
        ) : null}

        {/* Nivel */}
        <View style={[cardStyles.badge, { backgroundColor: palette.fg }]}>
          <Text style={cardStyles.badgeText}>
            {LEVEL_LABEL[displayLevel].toUpperCase()}
          </Text>
        </View>
      </View>
    );
  }

  // ── Pill (variante por defecto) ───────────────────────────────────────────

  return (
    <View style={[pillStyles.container, { backgroundColor: palette.bg }]}>
      <Text style={[pillStyles.label, { color: palette.fg }]}>{label}</Text>
      <View style={[pillStyles.badge, { backgroundColor: palette.fg }]}>
        <Text style={pillStyles.badgeText}>
          {LEVEL_LABEL[displayLevel].toUpperCase()}
        </Text>
      </View>
    </View>
  );
}

// ─── Estilos: pill ────────────────────────────────────────────────────────────

const pillStyles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 6,
  },
  label: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
  },
  badge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 10,
  },
  badgeText: {
    fontSize: 9,
    fontFamily: "Inter_700Bold",
    color: "#ffffff",
    letterSpacing: 0.5,
  },
});

// ─── Estilos: card ────────────────────────────────────────────────────────────

const cardStyles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 14,
    paddingHorizontal: 8,
    borderRadius: 16,
    gap: 6,
    minWidth: 0,
  },
  iconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  label: {
    fontSize: 11,
    fontFamily: "Inter_500Medium",
    textAlign: "center",
  },
  value: {
    fontSize: 10,
    fontFamily: "Inter_600SemiBold",
    textAlign: "center",
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  badgeText: {
    fontSize: 9,
    fontFamily: "Inter_700Bold",
    color: "#ffffff",
    letterSpacing: 0.5,
  },
});
