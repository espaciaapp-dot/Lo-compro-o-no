// HistoryItem — fila compacta del historial (usada en el Home para los 3 ítems recientes)

import React from "react";
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { ProductAnalysis, Verdict } from "@/types";
import { useColors } from "@/hooks/useColors";
import { scoreToColor } from "@/utils/scoreColor";

interface HistoryItemProps {
  item: ProductAnalysis;
  onPress?: () => void;
}

const VERDICT_CONFIG: Record<Verdict, { shortLabel: string }> = {
  lo_compro:           { shortLabel: "LO COMPRO" },
  lo_compro_con_matiz: { shortLabel: "CON MATIZ" },
  no_lo_compro:        { shortLabel: "NO COMPRO" },
};

function formatDate(isoString: string): string {
  const d = new Date(isoString);
  return d.toLocaleDateString("es-CL", { day: "numeric", month: "short" });
}

export function HistoryItem({ item, onPress }: HistoryItemProps) {
  const colors     = useColors();
  const verdict    = VERDICT_CONFIG[item.verdict];
  const scoreColor = scoreToColor(item.score, colors);

  return (
    <TouchableOpacity
      style={[styles.container, { backgroundColor: colors.card, borderColor: colors.border }]}
      onPress={onPress}
      activeOpacity={0.75}
      testID={`history-item-${item.barcode}`}
    >
      {/* Score circle */}
      <View
        style={[
          styles.scoreCircle,
          { backgroundColor: `${scoreColor}18`, borderColor: scoreColor },
        ]}
      >
        <Text style={[styles.scoreText, { color: scoreColor }]}>{item.score}</Text>
      </View>

      {/* Product info */}
      <View style={styles.info}>
        <Text style={[styles.name, { color: colors.foreground }]} numberOfLines={1}>
          {item.productName}
        </Text>
        <Text style={[styles.meta, { color: colors.mutedForeground }]}>
          {formatDate(item.analyzedAt)} · {item.frequency}
        </Text>
      </View>

      {/* Verdict badge */}
      <View style={[styles.verdictBadge, { backgroundColor: `${scoreColor}15` }]}>
        <Text style={[styles.verdictText, { color: scoreColor }]}>
          {verdict.shortLabel}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    gap: 12,
    marginBottom: 8,
  },
  scoreCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  scoreText: {
    fontSize: 14,
    fontFamily: "Inter_700Bold",
  },
  info: {
    flex: 1,
  },
  name: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    marginBottom: 2,
  },
  meta: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
  },
  verdictBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  verdictText: {
    fontSize: 9,
    fontFamily: "Inter_700Bold",
    letterSpacing: 0.5,
  },
});
