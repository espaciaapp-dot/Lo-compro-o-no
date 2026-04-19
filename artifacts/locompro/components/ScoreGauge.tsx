// ScoreGauge — circular score display with color coding

import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { useColors } from "@/hooks/useColors";

interface ScoreGaugeProps {
  score: number; // 1–100
  size?: number;
}

export function ScoreGauge({ score, size = 120 }: ScoreGaugeProps) {
  const colors = useColors();

  // Color based on score ranges
  const scoreColor =
    score >= 65
      ? colors.scoreGood
      : score >= 40
      ? colors.scoreOk
      : colors.scoreBad;

  const fontSize = size * 0.32;
  const labelSize = size * 0.12;
  const ringWidth = size * 0.09;
  const innerSize = size - ringWidth * 2 - 8;

  return (
    <View style={[styles.wrapper, { width: size, height: size }]}>
      {/* Outer ring */}
      <View
        style={[
          styles.ring,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            borderWidth: ringWidth,
            borderColor: scoreColor,
          },
        ]}
      />
      {/* Background ring (track) */}
      <View
        style={[
          styles.track,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            borderWidth: ringWidth,
            borderColor: `${scoreColor}22`,
          },
        ]}
      />
      {/* Center content */}
      <View style={styles.center}>
        <Text style={[styles.score, { fontSize, color: scoreColor }]}>
          {score}
        </Text>
        <Text style={[styles.label, { fontSize: labelSize, color: colors.mutedForeground }]}>
          / 100
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  track: {
    position: "absolute",
    top: 0,
    left: 0,
  },
  ring: {
    position: "absolute",
    top: 0,
    left: 0,
  },
  center: {
    alignItems: "center",
    justifyContent: "center",
  },
  score: {
    fontFamily: "Inter_700Bold",
    lineHeight: undefined,
  },
  label: {
    fontFamily: "Inter_400Regular",
    marginTop: -4,
  },
});
