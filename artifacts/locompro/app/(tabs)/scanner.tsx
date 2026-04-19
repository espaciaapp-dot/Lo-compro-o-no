// Scanner screen — barcode scanner + frequency selector

import { CameraView, useCameraPermissions } from "expo-camera";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import React, { useRef, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColors } from "@/hooks/useColors";
import { usePlan } from "@/context/PlanContext";
import { fetchProduct } from "@/services/openFoodFacts";
import { scoreProduct } from "@/utils/scoreProduct";
import { saveToHistory } from "@/utils/storage";
import { ConsumptionFrequency } from "@/types";
import { Feather } from "@expo/vector-icons";

type ScanStep = "choose_frequency" | "scanning" | "loading";

const FREQUENCIES: { value: ConsumptionFrequency; label: string; desc: string }[] = [
  { value: "ocasional", label: "Ocasional", desc: "1–2 veces por semana o menos" },
  { value: "moderado", label: "Moderado", desc: "3–4 veces por semana" },
  { value: "frecuente", label: "Frecuente", desc: "Casi todos los dias" },
];

export default function ScannerScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [permission, requestPermission] = useCameraPermissions();
  const { plan, canAnalyze, recordUsage } = usePlan();
  const [step, setStep] = useState<ScanStep>("choose_frequency");
  const [frequency, setFrequency] = useState<ConsumptionFrequency>("moderado");
  const [manualBarcode, setManualBarcode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const scannedRef = useRef(false);


  const topPad = Platform.OS === "web" ? Math.max(insets.top, 67) : insets.top;

  async function handleBarcode(barcode: string) {
    if (scannedRef.current) return;
    scannedRef.current = true;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setStep("loading");
    setError(null);

    try {
      const raw = await fetchProduct(barcode);
      const analysis = scoreProduct(raw, frequency, plan === "pro");
      await saveToHistory(analysis);
      await recordUsage();

      router.push({
        pathname: "/result",
        params: { analysisJson: JSON.stringify(analysis) },
      });
    } catch (e) {
      setError("Error al analizar el producto. Intenta nuevamente.");
      scannedRef.current = false;
      setStep("scanning");
    }
  }

  async function handleManualSubmit() {
    const code = manualBarcode.trim();
    if (!code) return;
    await handleBarcode(code);
  }

  // ─── Permission denied / not determined ───────────────────────────────────
  if (!permission) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  // ─── Step 1: Choose frequency ─────────────────────────────────────────────
  if (step === "choose_frequency") {
    return (
      <View
        style={[styles.container, { backgroundColor: colors.background }]}
      >
        <View
          style={[
            styles.freqContent,
            { paddingTop: topPad + 20, paddingBottom: insets.bottom + 100 },
          ]}
        >
          <Text style={[styles.freqTitle, { color: colors.foreground }]}>
            Frecuencia de consumo
          </Text>
          <Text style={[styles.freqSubtitle, { color: colors.mutedForeground }]}>
            Esto ajusta el analisis para tu habito real
          </Text>

          <View style={styles.freqOptions}>
            {FREQUENCIES.map((f) => {
              const selected = frequency === f.value;
              return (
                <TouchableOpacity
                  key={f.value}
                  style={[
                    styles.freqOption,
                    {
                      backgroundColor: selected ? colors.secondary : colors.card,
                      borderColor: selected ? colors.primary : colors.border,
                      borderWidth: selected ? 2 : 1,
                    },
                  ]}
                  onPress={() => setFrequency(f.value)}
                  activeOpacity={0.8}
                  testID={`freq-${f.value}`}
                >
                  <View style={styles.freqOptionContent}>
                    <Text
                      style={[
                        styles.freqLabel,
                        {
                          color: selected ? colors.primary : colors.foreground,
                        },
                      ]}
                    >
                      {f.label}
                    </Text>
                    <Text
                      style={[
                        styles.freqDesc,
                        { color: colors.mutedForeground },
                      ]}
                    >
                      {f.desc}
                    </Text>
                  </View>
                  {selected && (
                    <Feather name="check-circle" size={20} color={colors.primary} />
                  )}
                </TouchableOpacity>
              );
            })}
          </View>

          <TouchableOpacity
            style={[styles.continueBtn, { backgroundColor: colors.primary }]}
            onPress={() => {
              if (Platform.OS === "web") {
                setStep("scanning");
              } else if (!permission.granted) {
                requestPermission().then(() => setStep("scanning"));
              } else {
                setStep("scanning");
              }
            }}
            activeOpacity={0.85}
            testID="continue-to-scan"
          >
            <Text style={[styles.continueBtnText, { color: colors.primaryForeground }]}>
              Continuar
            </Text>
            <Feather name="arrow-right" size={18} color={colors.primaryForeground} />
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // ─── Step 2: Loading ──────────────────────────────────────────────────────
  if (step === "loading") {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={[styles.loadingText, { color: colors.mutedForeground }]}>
          Analizando producto...
        </Text>
      </View>
    );
  }

  // ─── Step 3: Camera scanner ───────────────────────────────────────────────
  return (
    <View style={styles.scanContainer}>
      {Platform.OS !== "web" && permission.granted ? (
        <CameraView
          style={StyleSheet.absoluteFill}
          barcodeScannerSettings={{ barcodeTypes: ["ean13", "ean8", "upc_a", "upc_e", "code128", "code39"] }}
          onBarcodeScanned={({ data }) => handleBarcode(data)}
        />
      ) : (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: "#111" }]} />
      )}

      {/* Overlay */}
      <View style={[styles.overlay, { paddingTop: topPad + 16 }]}>
        {/* Back button */}
        <TouchableOpacity
          style={[styles.backBtn, { backgroundColor: "rgba(0,0,0,0.5)" }]}
          onPress={() => setStep("choose_frequency")}
        >
          <Feather name="arrow-left" size={20} color="#fff" />
        </TouchableOpacity>

        {/* Scanning frame */}
        <View style={styles.frameContainer}>
          <View style={styles.frame}>
            <View style={[styles.corner, styles.cornerTL]} />
            <View style={[styles.corner, styles.cornerTR]} />
            <View style={[styles.corner, styles.cornerBL]} />
            <View style={[styles.corner, styles.cornerBR]} />
          </View>
          <Text style={styles.scanHint}>
            {Platform.OS === "web"
              ? "Escaner no disponible en web"
              : "Centra el codigo de barras"}
          </Text>
        </View>

        {/* Manual input */}
        <View
          style={[
            styles.manualContainer,
            {
              backgroundColor: "rgba(0,0,0,0.75)",
              paddingBottom: insets.bottom + 24,
            },
          ]}
        >
          <Text style={styles.manualLabel}>O ingresa el codigo manualmente</Text>
          <View style={styles.manualRow}>
            <TextInput
              style={[styles.manualInput, { color: "#fff", borderColor: "rgba(255,255,255,0.3)" }]}
              value={manualBarcode}
              onChangeText={setManualBarcode}
              placeholder="Ej: 7790580000000"
              placeholderTextColor="rgba(255,255,255,0.4)"
              keyboardType="numeric"
              returnKeyType="search"
              onSubmitEditing={handleManualSubmit}
              testID="manual-barcode-input"
            />
            <TouchableOpacity
              style={[styles.manualBtn, { backgroundColor: colors.primary }]}
              onPress={handleManualSubmit}
              testID="manual-submit-btn"
            >
              <Feather name="search" size={18} color="#fff" />
            </TouchableOpacity>
          </View>
          {error && (
            <Text style={styles.errorText}>{error}</Text>
          )}
        </View>
      </View>
    </View>
  );
}

const CORNER_SIZE = 24;
const CORNER_WIDTH = 3;

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  loadingText: { fontSize: 15, fontFamily: "Inter_400Regular" },
  freqContent: {
    flex: 1,
    paddingHorizontal: 20,
  },
  freqTitle: {
    fontSize: 24,
    fontFamily: "Inter_700Bold",
    marginBottom: 6,
  },
  freqSubtitle: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    marginBottom: 28,
  },
  freqOptions: { gap: 12, marginBottom: 32 },
  freqOption: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    borderRadius: 14,
  },
  freqOptionContent: { flex: 1 },
  freqLabel: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
  },
  freqDesc: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    marginTop: 2,
  },
  continueBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
    borderRadius: 14,
    gap: 8,
  },
  continueBtnText: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
  },
  scanContainer: { flex: 1, backgroundColor: "#000" },
  overlay: {
    flex: 1,
    paddingHorizontal: 20,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "flex-start",
    marginBottom: 20,
  },
  frameContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 20,
  },
  frame: {
    width: 240,
    height: 160,
    position: "relative",
  },
  corner: {
    position: "absolute",
    width: CORNER_SIZE,
    height: CORNER_SIZE,
    borderColor: "#ffffff",
  },
  cornerTL: {
    top: 0,
    left: 0,
    borderTopWidth: CORNER_WIDTH,
    borderLeftWidth: CORNER_WIDTH,
    borderTopLeftRadius: 4,
  },
  cornerTR: {
    top: 0,
    right: 0,
    borderTopWidth: CORNER_WIDTH,
    borderRightWidth: CORNER_WIDTH,
    borderTopRightRadius: 4,
  },
  cornerBL: {
    bottom: 0,
    left: 0,
    borderBottomWidth: CORNER_WIDTH,
    borderLeftWidth: CORNER_WIDTH,
    borderBottomLeftRadius: 4,
  },
  cornerBR: {
    bottom: 0,
    right: 0,
    borderBottomWidth: CORNER_WIDTH,
    borderRightWidth: CORNER_WIDTH,
    borderBottomRightRadius: 4,
  },
  scanHint: {
    color: "rgba(255,255,255,0.7)",
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
  },
  manualContainer: {
    paddingHorizontal: 16,
    paddingTop: 20,
    gap: 10,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    marginHorizontal: -20,
  },
  manualLabel: {
    color: "rgba(255,255,255,0.6)",
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
  },
  manualRow: {
    flexDirection: "row",
    gap: 8,
  },
  manualInput: {
    flex: 1,
    height: 46,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
  },
  manualBtn: {
    width: 46,
    height: 46,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  errorText: {
    color: "#fca5a5",
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
  },
});
