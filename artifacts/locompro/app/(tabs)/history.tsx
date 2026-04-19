/**
 * history.tsx — pantalla completa de historial local
 *
 * Características:
 *   • Estadísticas resumen (total, promedio, distribución de veredictos)
 *   • Filtros por veredicto: Todos / Lo compro / Con matiz / No lo compro
 *   • Agrupación por día: "Hoy", "Ayer", fechas específicas
 *   • Tap en ítem → ver resultado completo
 *   • Borrado individual por ítem
 *   • Borrado total desde el header
 */

import { router } from "expo-router";
import React, { useCallback, useMemo, useState } from "react";
import {
  Alert,
  FlatList,
  Platform,
  SectionList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";
import { clearHistory, loadHistory, removeFromHistory } from "@/utils/storage";
import { ProductAnalysis, Verdict } from "@/types";

// ─── Tipos helpers ────────────────────────────────────────────────────────────

type FilterKey = "all" | Verdict;

interface Section {
  title: string;
  data: ProductAnalysis[];
}

// ─── Config de filtros ────────────────────────────────────────────────────────

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: "all", label: "Todos" },
  { key: "lo_compro", label: "Lo compro" },
  { key: "lo_compro_con_matiz", label: "Con matiz" },
  { key: "no_lo_compro", label: "No lo compro" },
];

// ─── Helpers de fecha ─────────────────────────────────────────────────────────

function dayKey(isoString: string): string {
  const d = new Date(isoString);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

function dayLabel(isoString: string): string {
  const d = new Date(isoString);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);

  if (dayKey(isoString) === dayKey(today.toISOString())) return "Hoy";
  if (dayKey(isoString) === dayKey(yesterday.toISOString())) return "Ayer";
  return d.toLocaleDateString("es-CL", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}

function formatTime(isoString: string): string {
  const d = new Date(isoString);
  return d.toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" });
}

// ─── Score color ──────────────────────────────────────────────────────────────

function getScoreColor(score: number, colors: ReturnType<typeof import("@/hooks/useColors").useColors>) {
  if (score >= 65) return colors.verdictGreen;
  if (score >= 40) return colors.verdictYellow;
  return colors.verdictRed;
}

// ─── Etiquetas de veredicto ───────────────────────────────────────────────────

const VERDICT_LABEL: Record<Verdict, string> = {
  lo_compro: "Lo compro",
  lo_compro_con_matiz: "Con matiz",
  no_lo_compro: "No lo compro",
};

const FREQUENCY_LABEL: Record<string, string> = {
  ocasional: "Ocasional",
  moderado: "Moderado",
  frecuente: "Frecuente",
};

// ─── Componente HistoryCard ───────────────────────────────────────────────────

interface HistoryCardProps {
  item: ProductAnalysis;
  onPress: () => void;
  onDelete: () => void;
}

function HistoryCard({ item, onPress, onDelete }: HistoryCardProps) {
  const colors = useColors();
  const scoreColor = getScoreColor(item.score, colors);

  return (
    <TouchableOpacity
      style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}
      onPress={onPress}
      activeOpacity={0.75}
      testID={`history-card-${item.barcode}`}
    >
      {/* Score circle */}
      <View
        style={[
          styles.scoreCircle,
          { backgroundColor: `${scoreColor}15`, borderColor: scoreColor },
        ]}
      >
        <Text style={[styles.scoreNum, { color: scoreColor }]}>{item.score}</Text>
        <Text style={[styles.scoreSub, { color: scoreColor }]}>pts</Text>
      </View>

      {/* Info */}
      <View style={styles.cardBody}>
        <Text
          style={[styles.cardName, { color: colors.foreground }]}
          numberOfLines={1}
        >
          {item.productName}
        </Text>

        {/* Verdict + frecuencia en una sola fila */}
        <View style={styles.badgeRow}>
          <View
            style={[
              styles.verdictPill,
              { backgroundColor: `${scoreColor}18` },
            ]}
          >
            <Text style={[styles.verdictPillText, { color: scoreColor }]}>
              {VERDICT_LABEL[item.verdict]}
            </Text>
          </View>
          <View
            style={[
              styles.freqPill,
              { backgroundColor: colors.muted, borderColor: colors.border },
            ]}
          >
            <Feather name="repeat" size={9} color={colors.mutedForeground} />
            <Text style={[styles.freqPillText, { color: colors.mutedForeground }]}>
              {FREQUENCY_LABEL[item.frequency] ?? item.frequency}
            </Text>
          </View>
        </View>

        {/* Hora */}
        <Text style={[styles.cardTime, { color: colors.mutedForeground }]}>
          {formatTime(item.analyzedAt)}
        </Text>
      </View>

      {/* Botón borrar */}
      <TouchableOpacity
        style={styles.deleteBtn}
        onPress={onDelete}
        hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        testID={`delete-item-${item.barcode}`}
      >
        <Feather name="trash-2" size={15} color={colors.mutedForeground} />
      </TouchableOpacity>
    </TouchableOpacity>
  );
}

// ─── Pantalla principal ───────────────────────────────────────────────────────

export default function HistoryScreen() {
  const colors  = useColors();
  const insets  = useSafeAreaInsets();
  const [history, setHistory] = useState<ProductAnalysis[]>([]);
  const [filter, setFilter] = useState<FilterKey>("all");

  const topPad = Platform.OS === "web" ? Math.max(insets.top, 67) : insets.top;
  const botPad = Platform.OS === "web" ? 34 : insets.bottom;

  // Recargar al enfocar la pestaña
  useFocusEffect(
    useCallback(() => {
      loadHistory().then(setHistory);
    }, [])
  );

  // ── Estadísticas ──────────────────────────────────────────────────────────

  const stats = useMemo(() => {
    if (!history.length) return null;
    const avg = Math.round(history.reduce((s, h) => s + h.score, 0) / history.length);
    const lo   = history.filter((h) => h.verdict === "lo_compro").length;
    const con  = history.filter((h) => h.verdict === "lo_compro_con_matiz").length;
    const no   = history.filter((h) => h.verdict === "no_lo_compro").length;
    return { avg, lo, con, no, total: history.length };
  }, [history]);

  // ── Filtrado ──────────────────────────────────────────────────────────────

  const filtered = useMemo(
    () =>
      filter === "all"
        ? history
        : history.filter((h) => h.verdict === filter),
    [history, filter]
  );

  // ── Agrupación por día ────────────────────────────────────────────────────

  const sections: Section[] = useMemo(() => {
    const map = new Map<string, { label: string; items: ProductAnalysis[] }>();
    for (const item of filtered) {
      const key = dayKey(item.analyzedAt);
      if (!map.has(key)) {
        map.set(key, { label: dayLabel(item.analyzedAt), items: [] });
      }
      map.get(key)!.items.push(item);
    }
    return Array.from(map.values()).map((g) => ({
      title: g.label,
      data: g.items,
    }));
  }, [filtered]);

  // ── Handlers ──────────────────────────────────────────────────────────────

  function handleDeleteItem(item: ProductAnalysis) {
    Alert.alert("Eliminar análisis", `¿Eliminar "${item.productName}"?`, [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Eliminar",
        style: "destructive",
        onPress: async () => {
          await removeFromHistory(item.barcode);
          setHistory((prev) =>
            prev.filter((h) => !(h.barcode === item.barcode && h.analyzedAt === item.analyzedAt))
          );
        },
      },
    ]);
  }

  function handleClearAll() {
    Alert.alert(
      "Borrar historial",
      "Se eliminarán todos los análisis guardados. Esta acción no se puede deshacer.",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Borrar todo",
          style: "destructive",
          onPress: async () => {
            await clearHistory();
            setHistory([]);
          },
        },
      ]
    );
  }

  // ── Render sección ────────────────────────────────────────────────────────

  function renderSectionHeader({ section }: { section: Section }) {
    return (
      <View style={[styles.sectionHeader, { backgroundColor: colors.background }]}>
        <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>
          {section.title.charAt(0).toUpperCase() + section.title.slice(1)}
        </Text>
        <View style={[styles.sectionLine, { backgroundColor: colors.border }]} />
      </View>
    );
  }

  // ── Empty state ───────────────────────────────────────────────────────────

  function renderEmpty() {
    if (filter !== "all") {
      return (
        <View style={styles.emptyState}>
          <Feather name="filter" size={36} color={colors.mutedForeground} />
          <Text style={[styles.emptyTitle, { color: colors.foreground }]}>
            Sin resultados
          </Text>
          <Text style={[styles.emptyDesc, { color: colors.mutedForeground }]}>
            No hay análisis con este veredicto
          </Text>
          <TouchableOpacity
            onPress={() => setFilter("all")}
            style={[styles.emptyBtn, { borderColor: colors.border }]}
          >
            <Text style={[styles.emptyBtnText, { color: colors.primary }]}>
              Ver todos
            </Text>
          </TouchableOpacity>
        </View>
      );
    }
    return (
      <View style={styles.emptyState}>
        <View style={[styles.emptyIcon, { backgroundColor: colors.muted }]}>
          <Feather name="clock" size={32} color={colors.mutedForeground} />
        </View>
        <Text style={[styles.emptyTitle, { color: colors.foreground }]}>
          Sin análisis aún
        </Text>
        <Text style={[styles.emptyDesc, { color: colors.mutedForeground }]}>
          Escanea tu primer producto{"\n"}para comenzar tu historial
        </Text>
        <TouchableOpacity
          style={[styles.scanBtn, { backgroundColor: colors.primary }]}
          onPress={() => router.push("/(tabs)/scanner")}
        >
          <Feather name="camera" size={16} color={colors.primaryForeground} />
          <Text style={[styles.scanBtnText, { color: colors.primaryForeground }]}>
            Escanear ahora
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  // ── JSX ───────────────────────────────────────────────────────────────────

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>

      {/* ── Header ──────────────────────────────────────────────────────────── */}
      <View
        style={[
          styles.header,
          {
            paddingTop: topPad + 16,
            borderBottomColor: colors.border,
          },
        ]}
      >
        <View>
          <Text style={[styles.headerTitle, { color: colors.foreground }]}>
            Historial
          </Text>
          {stats && (
            <Text style={[styles.headerCount, { color: colors.mutedForeground }]}>
              {stats.total} {stats.total === 1 ? "análisis" : "análisis"}
            </Text>
          )}
        </View>
        {history.length > 0 && (
          <TouchableOpacity
            onPress={handleClearAll}
            testID="clear-history-btn"
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Feather name="trash-2" size={19} color={colors.destructive} />
          </TouchableOpacity>
        )}
      </View>

      {/* ── Stats resumen ────────────────────────────────────────────────────── */}
      {stats && (
        <View style={[styles.statsRow, { borderBottomColor: colors.border }]}>
          <View style={styles.statCell}>
            <Text style={[styles.statValue, { color: colors.foreground }]}>
              {stats.avg}
            </Text>
            <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>
              Promedio
            </Text>
          </View>
          <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
          <View style={styles.statCell}>
            <Text style={[styles.statValue, { color: colors.verdictGreen }]}>
              {stats.lo}
            </Text>
            <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>
              Lo compro
            </Text>
          </View>
          <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
          <View style={styles.statCell}>
            <Text style={[styles.statValue, { color: colors.verdictYellow }]}>
              {stats.con}
            </Text>
            <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>
              Con matiz
            </Text>
          </View>
          <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
          <View style={styles.statCell}>
            <Text style={[styles.statValue, { color: colors.verdictRed }]}>
              {stats.no}
            </Text>
            <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>
              No compro
            </Text>
          </View>
        </View>
      )}

      {/* ── Filtros ──────────────────────────────────────────────────────────── */}
      {history.length > 0 && (
        <FlatList
          horizontal
          data={FILTERS}
          keyExtractor={(f) => f.key}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filtersRow}
          renderItem={({ item: f }) => {
            const active = filter === f.key;
            return (
              <TouchableOpacity
                style={[
                  styles.filterChip,
                  {
                    backgroundColor: active ? colors.primary : colors.muted,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}
                onPress={() => setFilter(f.key)}
                activeOpacity={0.75}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    { color: active ? colors.primaryForeground : colors.mutedForeground },
                  ]}
                >
                  {f.label}
                </Text>
              </TouchableOpacity>
            );
          }}
        />
      )}

      {/* ── Lista agrupada por día ────────────────────────────────────────────── */}
      <SectionList
        sections={sections}
        keyExtractor={(item) => item.barcode + item.analyzedAt}
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: botPad + 100 },
        ]}
        showsVerticalScrollIndicator={false}
        stickySectionHeadersEnabled={false}
        ListEmptyComponent={renderEmpty()}
        renderSectionHeader={renderSectionHeader}
        renderItem={({ item }) => (
          <HistoryCard
            item={item}
            onPress={() =>
              router.push({
                pathname: "/result",
                params: { analysisJson: JSON.stringify(item) },
              })
            }
            onDelete={() => handleDeleteItem(item)}
          />
        )}
      />
    </View>
  );
}

// ─── Estilos ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  screen: { flex: 1 },

  // Header
  header: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  headerTitle: {
    fontSize: 26,
    fontFamily: "Inter_700Bold",
    lineHeight: 30,
  },
  headerCount: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    marginTop: 2,
  },

  // Stats
  statsRow: {
    flexDirection: "row",
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
  },
  statCell: {
    flex: 1,
    alignItems: "center",
  },
  statValue: {
    fontSize: 20,
    fontFamily: "Inter_700Bold",
  },
  statLabel: {
    fontSize: 10,
    fontFamily: "Inter_500Medium",
    marginTop: 1,
    textAlign: "center",
  },
  statDivider: {
    width: 1,
    marginVertical: 4,
  },

  // Filtros
  filtersRow: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
  },
  filterChipText: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
  },

  // Lista
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 4,
  },

  // Section headers
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 10,
  },
  sectionTitle: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    textTransform: "capitalize",
    flexShrink: 0,
  },
  sectionLine: {
    flex: 1,
    height: 1,
  },

  // Card de historial
  card: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    gap: 12,
    marginBottom: 8,
  },
  scoreCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  scoreNum: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
    lineHeight: 18,
  },
  scoreSub: {
    fontSize: 8,
    fontFamily: "Inter_500Medium",
    lineHeight: 10,
  },
  cardBody: {
    flex: 1,
    gap: 4,
  },
  cardName: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    lineHeight: 18,
  },
  badgeRow: {
    flexDirection: "row",
    gap: 6,
    alignItems: "center",
    flexWrap: "wrap",
  },
  verdictPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  verdictPillText: {
    fontSize: 10,
    fontFamily: "Inter_700Bold",
    letterSpacing: 0.2,
  },
  freqPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
  },
  freqPillText: {
    fontSize: 9,
    fontFamily: "Inter_500Medium",
  },
  cardTime: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
  },
  deleteBtn: {
    padding: 6,
  },

  // Empty state
  emptyState: {
    alignItems: "center",
    paddingTop: 60,
    paddingHorizontal: 40,
    gap: 10,
  },
  emptyIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: 18,
    fontFamily: "Inter_600SemiBold",
    textAlign: "center",
  },
  emptyDesc: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    lineHeight: 19,
  },
  scanBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 24,
    paddingVertical: 13,
    borderRadius: 14,
    marginTop: 8,
  },
  scanBtnText: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
  },
  emptyBtn: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    marginTop: 8,
  },
  emptyBtnText: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
  },
});
