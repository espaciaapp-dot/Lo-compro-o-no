// NutrientChip — displays a nutrient level badge (low/mid/high)

import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { NutrientLevel } from "@/types";
import { useColors } from "@/hooks/useColors";

interface NutrientChipProps {
  label: string;
  level: NutrientLevel;
  inverted?: boolean; // if true, "alto" is good (e.g. protein)
}

export function NutrientChip({ label, level, inverted = false }: NutrientChipProps) {
  const colors = useColors();

  // For protein: "bajo" level means high protein (bad level display) — adjust display
  const displayLevel = inverted
    ? level === "bajo" ? "alto" : level === "alto" ? "bajo" : "medio"
    : level;

  const levelConfig = {
    bajo: {
      bg: colors.levelLowBg,
      fg: colors.levelLow,
      label: "Bajo",
    },
    medio: {
      bg: colors.levelMidBg,
      fg: colors.levelMid,
      label: "Medio",
    },
    alto: {
      bg: colors.levelHighBg,
      fg: colors.levelHigh,
      label: "Alto",
    },
  };

  // Actual risk level determines color — for protein, invert the risk
  const riskLevel = inverted
    ? level === "bajo" ? "bajo" : level === "alto" ? "alto" : "medio"
    : level;

  const config = levelConfig[riskLevel];

  return (
    <View style={[styles.container, { backgroundColor: config.bg }]}>
      <Text style={[styles.label, { color: config.fg }]}>{label}</Text>
      <View style={[styles.badge, { backgroundColor: config.fg }]}>
        <Text style={styles.badgeText}>{displayLevel.toUpperCase()}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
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
