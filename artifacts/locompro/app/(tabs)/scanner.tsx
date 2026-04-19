// Scanner screen — escáner de código de barras con fallback manual
// Compatible con Expo Go (expo-camera v17)

import {
  CameraView,
  FlashMode,
  useCameraPermissions,
} from "expo-camera";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Keyboard,
  KeyboardAvoidingView,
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

// ─── Tipos ────────────────────────────────────────────────────────────────────

type Step = "frequency" | "camera" | "manual" | "loading";

const FREQUENCIES: {
  value: ConsumptionFrequency;
  label: string;
  desc: string;
  icon: "coffee" | "repeat" | "trending-up";
}[] = [
  {
    value: "ocasional",
    label: "Ocasional",
    desc: "1–2 veces por semana o menos",
    icon: "coffee",
  },
  {
    value: "moderado",
    label: "Moderado",
    desc: "3–4 veces por semana",
    icon: "repeat",
  },
  {
    value: "frecuente",
    label: "Frecuente",
    desc: "Casi todos los días",
    icon: "trending-up",
  },
];

// ─── Componente principal ─────────────────────────────────────────────────────

export default function ScannerScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [permission, requestPermission] = useCameraPermissions();
  const { plan, canAnalyze, recordUsage } = usePlan();

  const [step, setStep] = useState<Step>("frequency");
  const [frequency, setFrequency] = useState<ConsumptionFrequency>("moderado");
  const [manualCode, setManualCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [torch, setTorch] = useState(false);
  const scannedRef = useRef(false);
  const inputRef = useRef<TextInput>(null);

  // Línea de escaneo animada
  const scanLine = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (step !== "camera") return;
    scannedRef.current = false;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(scanLine, {
          toValue: 1,
          duration: 1800,
          useNativeDriver: true,
        }),
        Animated.timing(scanLine, {
          toValue: 0,
          duration: 1800,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [step]);

  // Foco en input al ir a modo manual
  useEffect(() => {
    if (step === "manual") {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [step]);

  const topPad = Platform.OS === "web" ? Math.max(insets.top, 20) : insets.top;
  const botPad = Platform.OS === "web" ? 34 : insets.bottom;

  // ── Análisis del código ────────────────────────────────────────────────────

  async function handleBarcode(barcode: string) {
    const code = barcode.trim();
    if (!code || scannedRef.current) return;
    scannedRef.current = true;

    if (Platform.OS !== "web") {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
    Keyboard.dismiss();
    setError(null);
    setStep("loading");

    try {
      const raw = await fetchProduct(code);
      const analysis = scoreProduct(raw, frequency, plan === "pro");
      await saveToHistory(analysis);
      await recordUsage();
      router.push({
        pathname: "/result",
        params: { analysisJson: JSON.stringify(analysis) },
      });
    } catch {
      setError("No se pudo analizar el producto. Verifica el código e intenta de nuevo.");
      scannedRef.current = false;
      setStep("manual");
    }
  }

  // ── Ir a cámara (solicita permiso si es necesario) ─────────────────────────

  async function goToCamera() {
    if (Platform.OS === "web") {
      setStep("manual");
      return;
    }
    if (!permission?.granted) {
      const result = await requestPermission();
      if (!result.granted) {
        setStep("manual");
        return;
      }
    }
    setStep("camera");
  }

  // ─── PASO 1: Frecuencia ────────────────────────────────────────────────────

  if (step === "frequency") {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background }]}>
        <View
          style={[
            styles.freqWrapper,
            { paddingTop: topPad + 24, paddingBottom: botPad + 24 },
          ]}
        >
          {/* Encabezado */}
          <Text style={[styles.freqTitle, { color: colors.foreground }]}>
            ¿Con qué frecuencia{"\n"}lo consumirás?
          </Text>
          <Text style={[styles.freqSubtitle, { color: colors.mutedForeground }]}>
            Esto ajusta el análisis a tu hábito real
          </Text>

          {/* Opciones */}
          <View style={styles.freqList}>
            {FREQUENCIES.map((f) => {
              const selected = frequency === f.value;
              return (
                <TouchableOpacity
                  key={f.value}
                  style={[
                    styles.freqOption,
                    {
                      backgroundColor: selected
                        ? colors.secondary
                        : colors.card,
                      borderColor: selected ? colors.primary : colors.border,
                      borderWidth: selected ? 2 : 1,
                    },
                  ]}
                  onPress={() => setFrequency(f.value)}
                  activeOpacity={0.8}
                  testID={`freq-${f.value}`}
                >
                  <View
                    style={[
                      styles.freqIconBox,
                      {
                        backgroundColor: selected
                          ? colors.primary
                          : colors.muted,
                      },
                    ]}
                  >
                    <Feather
                      name={f.icon}
                      size={18}
                      color={
                        selected ? colors.primaryForeground : colors.mutedForeground
                      }
                    />
                  </View>
                  <View style={styles.freqText}>
                    <Text
                      style={[
                        styles.freqLabel,
                        { color: selected ? colors.primary : colors.foreground },
                      ]}
                    >
                      {f.label}
                    </Text>
                    <Text
                      style={[styles.freqDesc, { color: colors.mutedForeground }]}
                    >
                      {f.desc}
                    </Text>
                  </View>
                  {selected && (
                    <Feather
                      name="check-circle"
                      size={20}
                      color={colors.primary}
                    />
                  )}
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Botón continuar */}
          <TouchableOpacity
            style={[styles.continueBtn, { backgroundColor: colors.primary }]}
            onPress={goToCamera}
            activeOpacity={0.88}
            testID="continue-to-scan"
          >
            <Feather name="camera" size={18} color={colors.primaryForeground} />
            <Text style={[styles.continueBtnText, { color: colors.primaryForeground }]}>
              Abrir escáner
            </Text>
          </TouchableOpacity>

          {/* Opción de ingreso manual directo */}
          <TouchableOpacity
            style={styles.manualLink}
            onPress={() => setStep("manual")}
          >
            <Text style={[styles.manualLinkText, { color: colors.mutedForeground }]}>
              Prefiero ingresar el código manualmente
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // ─── PASO: Cargando ────────────────────────────────────────────────────────

  if (step === "loading") {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={[styles.loadingTitle, { color: colors.foreground }]}>
          Analizando producto
        </Text>
        <Text style={[styles.loadingDesc, { color: colors.mutedForeground }]}>
          Consultando base de datos nutricional...
        </Text>
      </View>
    );
  }

  // ─── PASO: Ingreso manual ─────────────────────────────────────────────────

  if (step === "manual") {
    return (
      <KeyboardAvoidingView
        style={[styles.screen, { backgroundColor: colors.background }]}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <View
          style={[
            styles.manualWrapper,
            { paddingTop: topPad + 24, paddingBottom: botPad + 24 },
          ]}
        >
          {/* Encabezado */}
          <TouchableOpacity
            style={styles.backRow}
            onPress={() => {
              setError(null);
              setStep("frequency");
            }}
          >
            <Feather name="arrow-left" size={18} color={colors.mutedForeground} />
            <Text style={[styles.backText, { color: colors.mutedForeground }]}>
              Volver
            </Text>
          </TouchableOpacity>

          <View style={styles.manualIcon}>
            <Feather name="hash" size={28} color={colors.primary} />
          </View>
          <Text style={[styles.manualTitle, { color: colors.foreground }]}>
            Ingresa el código
          </Text>
          <Text style={[styles.manualSubtitle, { color: colors.mutedForeground }]}>
            Escríbelo tal como aparece bajo el código de barras
          </Text>

          {error && (
            <View
              style={[
                styles.errorBanner,
                { backgroundColor: colors.levelHighBg },
              ]}
            >
              <Feather name="alert-circle" size={14} color={colors.levelHigh} />
              <Text style={[styles.errorText, { color: colors.levelHigh }]}>
                {error}
              </Text>
            </View>
          )}

          {/* Input */}
          <View
            style={[
              styles.inputRow,
              { borderColor: colors.border, backgroundColor: colors.card },
            ]}
          >
            <TextInput
              ref={inputRef}
              style={[styles.input, { color: colors.foreground }]}
              value={manualCode}
              onChangeText={(t) => {
                setManualCode(t.replace(/\D/g, ""));
                setError(null);
              }}
              placeholder="Ej: 7790580000000"
              placeholderTextColor={colors.mutedForeground}
              keyboardType="number-pad"
              returnKeyType="search"
              onSubmitEditing={() => handleBarcode(manualCode)}
              maxLength={14}
              testID="manual-barcode-input"
            />
            {manualCode.length > 0 && (
              <TouchableOpacity
                onPress={() => setManualCode("")}
                style={styles.clearBtn}
              >
                <Feather name="x-circle" size={16} color={colors.mutedForeground} />
              </TouchableOpacity>
            )}
          </View>
          <Text style={[styles.inputHint, { color: colors.mutedForeground }]}>
            {manualCode.length}/14 dígitos
          </Text>

          {/* Botón analizar */}
          <TouchableOpacity
            style={[
              styles.analyzeBtn,
              {
                backgroundColor:
                  manualCode.length >= 8 ? colors.primary : colors.muted,
              },
            ]}
            onPress={() => handleBarcode(manualCode)}
            disabled={manualCode.length < 8}
            activeOpacity={0.88}
            testID="manual-submit-btn"
          >
            <Feather
              name="search"
              size={18}
              color={
                manualCode.length >= 8
                  ? colors.primaryForeground
                  : colors.mutedForeground
              }
            />
            <Text
              style={[
                styles.analyzeBtnText,
                {
                  color:
                    manualCode.length >= 8
                      ? colors.primaryForeground
                      : colors.mutedForeground,
                },
              ]}
            >
              Analizar producto
            </Text>
          </TouchableOpacity>

          {/* Volver a cámara (solo nativo) */}
          {Platform.OS !== "web" && permission?.granted && (
            <TouchableOpacity
              style={styles.cameraLink}
              onPress={() => {
                setError(null);
                setStep("camera");
              }}
            >
              <Feather name="camera" size={14} color={colors.primary} />
              <Text style={[styles.cameraLinkText, { color: colors.primary }]}>
                Usar cámara en su lugar
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </KeyboardAvoidingView>
    );
  }

  // ─── PASO: Cámara ─────────────────────────────────────────────────────────

  const frameH = 160;
  const frameW = 260;

  return (
    <View style={styles.cameraContainer}>
      {/* Cámara */}
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        enableTorch={torch}
        barcodeScannerSettings={{
          barcodeTypes: [
            "ean13",
            "ean8",
            "upc_a",
            "upc_e",
            "code128",
            "code39",
            "itf14",
          ],
        }}
        onBarcodeScanned={({ data }) => handleBarcode(data)}
      />

      {/* Capa oscura con ventana transparente (máscara visual) */}
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        {/* Zona superior */}
        <View style={[styles.maskTop, { backgroundColor: "rgba(0,0,0,0.55)" }]} />
        {/* Zona media: laterales + frame */}
        <View style={styles.maskMiddle}>
          <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.55)" }} />
          <View style={{ width: frameW, height: frameH }} />
          <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.55)" }} />
        </View>
        {/* Zona inferior */}
        <View style={[styles.maskBottom, { backgroundColor: "rgba(0,0,0,0.55)" }]} />
      </View>

      {/* Overlay de controles */}
      <View
        style={[
          styles.overlay,
          { paddingTop: topPad + 16, paddingBottom: botPad + 16 },
        ]}
      >
        {/* Barra superior: volver + linterna */}
        <View style={styles.topBar}>
          <TouchableOpacity
            style={[styles.iconBtn, { backgroundColor: "rgba(0,0,0,0.5)" }]}
            onPress={() => {
              setTorch(false);
              setStep("frequency");
            }}
          >
            <Feather name="arrow-left" size={20} color="#fff" />
          </TouchableOpacity>

          <Text style={styles.cameraTitle}>Escanear código</Text>

          <TouchableOpacity
            style={[
              styles.iconBtn,
              {
                backgroundColor: torch
                  ? "rgba(255,220,50,0.3)"
                  : "rgba(0,0,0,0.5)",
              },
            ]}
            onPress={() => setTorch((t) => !t)}
            testID="torch-btn"
          >
            <Feather
              name="zap"
              size={18}
              color={torch ? "#fde047" : "#fff"}
            />
          </TouchableOpacity>
        </View>

        {/* Marco de escaneo con línea animada */}
        <View style={styles.frameArea}>
          <View style={[styles.frame, { width: frameW, height: frameH }]}>
            {/* Esquinas */}
            <View style={[styles.corner, styles.cornerTL]} />
            <View style={[styles.corner, styles.cornerTR]} />
            <View style={[styles.corner, styles.cornerBL]} />
            <View style={[styles.corner, styles.cornerBR]} />

            {/* Línea de escaneo animada */}
            <Animated.View
              style={[
                styles.scanLine,
                {
                  transform: [
                    {
                      translateY: scanLine.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0, frameH - 2],
                      }),
                    },
                  ],
                },
              ]}
            />
          </View>

          <Text style={styles.frameHint}>
            Centra el código de barras dentro del marco
          </Text>
        </View>

        {/* Panel inferior: ingreso manual */}
        <View
          style={[
            styles.bottomPanel,
            { backgroundColor: "rgba(0,0,0,0.72)" },
          ]}
        >
          <Text style={styles.manualHint}>¿No funciona el escáner?</Text>
          <TouchableOpacity
            style={[styles.manualFallbackBtn, { borderColor: "rgba(255,255,255,0.35)" }]}
            onPress={() => {
              setTorch(false);
              setStep("manual");
            }}
            testID="go-to-manual-btn"
          >
            <Feather name="edit-2" size={14} color="#fff" />
            <Text style={styles.manualFallbackText}>
              Ingresar código manualmente
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

// ─── Estilos ──────────────────────────────────────────────────────────────────

const CORNER_LEN = 22;
const CORNER_W = 3;

const styles = StyleSheet.create({
  screen: { flex: 1 },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
    gap: 10,
  },
  loadingTitle: {
    fontSize: 18,
    fontFamily: "Inter_600SemiBold",
    marginTop: 8,
  },
  loadingDesc: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
  },

  // ── Frecuencia ──────────────────────────────────────────────────────────────
  freqWrapper: {
    flex: 1,
    paddingHorizontal: 20,
  },
  freqTitle: {
    fontSize: 24,
    fontFamily: "Inter_700Bold",
    lineHeight: 32,
    marginBottom: 6,
  },
  freqSubtitle: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    marginBottom: 28,
  },
  freqList: { gap: 10, marginBottom: 28 },
  freqOption: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    borderRadius: 14,
    gap: 12,
  },
  freqIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  freqText: { flex: 1 },
  freqLabel: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
  },
  freqDesc: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    marginTop: 1,
  },
  continueBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 15,
    borderRadius: 14,
    gap: 8,
    marginBottom: 14,
  },
  continueBtnText: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
  },
  manualLink: {
    alignItems: "center",
    paddingVertical: 6,
  },
  manualLinkText: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    textDecorationLine: "underline",
  },

  // ── Manual ──────────────────────────────────────────────────────────────────
  manualWrapper: {
    flex: 1,
    paddingHorizontal: 24,
  },
  backRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 28,
    alignSelf: "flex-start",
  },
  backText: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
  },
  manualIcon: {
    width: 60,
    height: 60,
    borderRadius: 18,
    backgroundColor: "#dcfce7",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  manualTitle: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
    marginBottom: 6,
  },
  manualSubtitle: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    marginBottom: 24,
    lineHeight: 20,
  },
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
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1.5,
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 52,
    marginBottom: 6,
  },
  input: {
    flex: 1,
    fontSize: 18,
    fontFamily: "Inter_500Medium",
    letterSpacing: 1,
  },
  clearBtn: {
    padding: 4,
  },
  inputHint: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    marginBottom: 24,
    marginLeft: 4,
  },
  analyzeBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 15,
    borderRadius: 14,
    gap: 8,
    marginBottom: 16,
  },
  analyzeBtnText: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
  },
  cameraLink: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 6,
  },
  cameraLinkText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
  },

  // ── Cámara ──────────────────────────────────────────────────────────────────
  cameraContainer: { flex: 1, backgroundColor: "#000" },
  maskTop: { height: "25%" },
  maskMiddle: { flexDirection: "row" },
  maskBottom: { flex: 1 },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: "space-between",
    paddingHorizontal: 20,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  iconBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
  },
  cameraTitle: {
    color: "#fff",
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
  },
  frameArea: {
    alignItems: "center",
    gap: 16,
  },
  frame: {
    position: "relative",
  },
  corner: {
    position: "absolute",
    width: CORNER_LEN,
    height: CORNER_LEN,
    borderColor: "#ffffff",
  },
  cornerTL: {
    top: 0,
    left: 0,
    borderTopWidth: CORNER_W,
    borderLeftWidth: CORNER_W,
    borderTopLeftRadius: 5,
  },
  cornerTR: {
    top: 0,
    right: 0,
    borderTopWidth: CORNER_W,
    borderRightWidth: CORNER_W,
    borderTopRightRadius: 5,
  },
  cornerBL: {
    bottom: 0,
    left: 0,
    borderBottomWidth: CORNER_W,
    borderLeftWidth: CORNER_W,
    borderBottomLeftRadius: 5,
  },
  cornerBR: {
    bottom: 0,
    right: 0,
    borderBottomWidth: CORNER_W,
    borderRightWidth: CORNER_W,
    borderBottomRightRadius: 5,
  },
  scanLine: {
    position: "absolute",
    left: 8,
    right: 8,
    height: 2,
    backgroundColor: "#4ade80",
    borderRadius: 1,
    shadowColor: "#4ade80",
    shadowOpacity: 0.9,
    shadowRadius: 4,
    elevation: 4,
  },
  frameHint: {
    color: "rgba(255,255,255,0.75)",
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    paddingHorizontal: 20,
  },
  bottomPanel: {
    borderRadius: 20,
    paddingVertical: 16,
    paddingHorizontal: 20,
    alignItems: "center",
    gap: 12,
    marginHorizontal: -4,
  },
  manualHint: {
    color: "rgba(255,255,255,0.55)",
    fontSize: 12,
    fontFamily: "Inter_400Regular",
  },
  manualFallbackBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 10,
    borderWidth: 1,
  },
  manualFallbackText: {
    color: "#fff",
    fontSize: 14,
    fontFamily: "Inter_500Medium",
  },
});
