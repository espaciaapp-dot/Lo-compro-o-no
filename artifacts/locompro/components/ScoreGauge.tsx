// ScoreGauge — visualización circular del puntaje 1–100

import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { useColors } from "@/hooks/useColors";
import { scoreToColor } from "@/utils/scoreColor";

interface ScoreGaugeProps {
  score: number; // 1–100
  size?: number;
}

export function ScoreGauge({ score, size = 120 }: ScoreGaugeProps) {
  const colors     = useColors();
  const scoreColor = scoreToColor(score, colors);

  const fontSize   = size * 0.32;
  const labelSize  = size * 0.12;
  const ringWidth  = size * 0.09;

  return (
    <View style={[styles.wrapper, { width: size, height: size }]}>
      {/* Track (background ring) */}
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
      {/* Active ring */}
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
      {/* Center content */}
      <View style={styles.center}>
        <Text style={[styles.score, { fontSize, color: scoreColor }]}>
          {score}
        </Text>
        <Text
          style={[
            styles.label,
            { fontSize: labelSize, color: colors.mutedForeground },
          ]}
        >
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
  },
  label: {
    fontFamily: "Inter_400Regular",
    marginTop: -4,
  },
});
