/**
 * scanner.tsx — captura del código de barras
 *
 * Responsabilidad única: obtener el código del producto.
 * Tras capturarlo (por cámara o entrada manual) navega a /frequency
 * para que el usuario elija frecuencia y complete el análisis.
 *
 * Compatible con Expo Go (expo-camera).
 */

import { CameraView, useCameraPermissions } from "expo-camera";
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
import { Feather } from "@expo/vector-icons";

type Step = "camera" | "manual";

export default function ScannerScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [permission, requestPermission] = useCameraPermissions();
  const { canAnalyze } = usePlan();

  // En web la cámara no está disponible — ir directo a manual
  const [step, setStep] = useState<Step>(
    Platform.OS === "web" ? "manual" : "camera"
  );
  const [manualCode, setManualCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [torch, setTorch] = useState(false);
  const scannedRef = useRef(false);
  const inputRef = useRef<TextInput>(null);

  // Línea de escaneo animada
  const scanLine = useRef(new Animated.Value(0)).current;

  // Solicitar permiso al montar (nativo)
  useEffect(() => {
    if (Platform.OS !== "web" && !permission?.granted) {
      requestPermission().then((r) => {
        if (!r.granted) setStep("manual");
      });
    }
  }, []);

  // Foco en input al entrar en modo manual
  useEffect(() => {
    if (step === "manual") {
      setTimeout(() => inputRef.current?.focus(), 150);
    }
  }, [step]);

  // Animación de línea de escaneo
  useEffect(() => {
    if (step !== "camera") return;
    scannedRef.current = false;
    const frameH = 160;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(scanLine, {
          toValue: frameH - 2,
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

  const topPad = Platform.OS === "web" ? Math.max(insets.top, 20) : insets.top;
  const botPad = Platform.OS === "web" ? 34 : insets.bottom;

  // ── Navegar a la pantalla de frecuencia ─────────────────────────────────────

  function goToFrequency(barcode: string) {
    const code = barcode.trim();
    if (!code || scannedRef.current) return;
    scannedRef.current = true;

    if (Platform.OS !== "web") {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
    Keyboard.dismiss();

    router.push({
      pathname: "/frequency",
      params: { barcode: code },
    });
  }

  // ── Pantalla de límite alcanzado ────────────────────────────────────────────

  if (!canAnalyze) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <View
          style={[
            styles.limitCard,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <Feather name="lock" size={28} color={colors.mutedForeground} />
          <Text style={[styles.limitTitle, { color: colors.foreground }]}>
            Límite mensual alcanzado
          </Text>
          <Text style={[styles.limitDesc, { color: colors.mutedForeground }]}>
            Actualizá al plan Pro para seguir analizando productos sin límite.
          </Text>
          <TouchableOpacity
            style={[styles.upgradeBtn, { backgroundColor: colors.primary }]}
            onPress={() => router.push("/(tabs)/plans")}
          >
            <Text
              style={[
                styles.upgradeBtnText,
                { color: colors.primaryForeground },
              ]}
            >
              Ver Plan Pro
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // ── Cargando permisos ───────────────────────────────────────────────────────

  if (Platform.OS !== "web" && !permission) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  // ── Pantalla manual ─────────────────────────────────────────────────────────

  if (step === "manual") {
    return (
      <KeyboardAvoidingView
        style={[styles.screen, { backgroundColor: colors.background }]}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <View
          style={[
            styles.manualWrapper,
            { paddingTop: topPad + 20, paddingBottom: botPad + 24 },
          ]}
        >
          {/* Volver a cámara (solo nativo con permiso) */}
          {Platform.OS !== "web" && permission?.granted ? (
            <TouchableOpacity
              style={styles.backRow}
              onPress={() => {
                setError(null);
                scannedRef.current = false;
                setStep("camera");
              }}
            >
              <Feather
                name="arrow-left"
                size={18}
                color={colors.mutedForeground}
              />
              <Text style={[styles.backText, { color: colors.mutedForeground }]}>
                Usar cámara
              </Text>
            </TouchableOpacity>
          ) : (
            <View style={{ height: 28 }} />
          )}

          {/* Icono y título */}
          <View
            style={[styles.manualIconBox, { backgroundColor: colors.secondary }]}
          >
            <Feather name="hash" size={28} color={colors.primary} />
          </View>
          <Text style={[styles.manualTitle, { color: colors.foreground }]}>
            Ingresar código
          </Text>
          <Text style={[styles.manualSubtitle, { color: colors.mutedForeground }]}>
            Escríbelo tal como aparece bajo el código de barras del producto
          </Text>

          {error && (
            <View
              style={[styles.errorBanner, { backgroundColor: "#fee2e2" }]}
            >
              <Feather name="alert-circle" size={14} color="#dc2626" />
              <Text style={[styles.errorText, { color: "#dc2626" }]}>
                {error}
              </Text>
            </View>
          )}

          {/* Campo de texto */}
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
                scannedRef.current = false;
              }}
              placeholder="Ej: 7790580000000"
              placeholderTextColor={colors.mutedForeground}
              keyboardType="number-pad"
              returnKeyType="search"
              onSubmitEditing={() => {
                if (manualCode.length >= 8) goToFrequency(manualCode);
                else setError("El código debe tener al menos 8 dígitos.");
              }}
              maxLength={14}
              testID="manual-barcode-input"
            />
            {manualCode.length > 0 && (
              <TouchableOpacity
                onPress={() => {
                  setManualCode("");
                  scannedRef.current = false;
                }}
                style={styles.clearBtn}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Feather
                  name="x-circle"
                  size={16}
                  color={colors.mutedForeground}
                />
              </TouchableOpacity>
            )}
          </View>
          <Text style={[styles.inputHint, { color: colors.mutedForeground }]}>
            {manualCode.length}/14 dígitos
          </Text>

          {/* Botón continuar */}
          <TouchableOpacity
            style={[
              styles.continueBtn,
              {
                backgroundColor:
                  manualCode.length >= 8 ? colors.primary : colors.muted,
              },
            ]}
            onPress={() => {
              if (manualCode.length >= 8) {
                goToFrequency(manualCode);
              } else {
                setError("El código debe tener al menos 8 dígitos.");
              }
            }}
            disabled={manualCode.length < 8}
            activeOpacity={0.88}
            testID="manual-submit-btn"
          >
            <Text
              style={[
                styles.continueBtnText,
                {
                  color:
                    manualCode.length >= 8
                      ? colors.primaryForeground
                      : colors.mutedForeground,
                },
              ]}
            >
              Continuar
            </Text>
            <Feather
              name="arrow-right"
              size={18}
              color={
                manualCode.length >= 8
                  ? colors.primaryForeground
                  : colors.mutedForeground
              }
            />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    );
  }

  // ── Pantalla de cámara ──────────────────────────────────────────────────────

  const frameH = 160;
  const frameW = 260;

  return (
    <View style={styles.cameraContainer}>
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
        onBarcodeScanned={({ data }) => goToFrequency(data)}
      />

      {/* Máscara oscura con ventana transparente */}
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <View style={[styles.maskTop, { backgroundColor: "rgba(0,0,0,0.55)" }]} />
        <View style={styles.maskMiddle}>
          <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.55)" }} />
          <View style={{ width: frameW, height: frameH }} />
          <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.55)" }} />
        </View>
        <View
          style={[styles.maskBottom, { backgroundColor: "rgba(0,0,0,0.55)" }]}
        />
      </View>

      {/* Controles */}
      <View
        style={[
          styles.overlay,
          { paddingTop: topPad + 16, paddingBottom: botPad + 16 },
        ]}
      >
        {/* Barra superior */}
        <View style={styles.topBar}>
          <TouchableOpacity
            style={[styles.iconBtn, { backgroundColor: "rgba(0,0,0,0.5)" }]}
            onPress={() => router.back()}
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
            <Feather name="zap" size={18} color={torch ? "#fde047" : "#fff"} />
          </TouchableOpacity>
        </View>

        {/* Marco + línea animada */}
        <View style={styles.frameArea}>
          <View style={[styles.frame, { width: frameW, height: frameH }]}>
            <View style={[styles.corner, styles.cornerTL]} />
            <View style={[styles.corner, styles.cornerTR]} />
            <View style={[styles.corner, styles.cornerBL]} />
            <View style={[styles.corner, styles.cornerBR]} />
            <Animated.View
              style={[
                styles.scanLine,
                { transform: [{ translateY: scanLine }] },
              ]}
            />
          </View>
          <Text style={styles.frameHint}>
            Centra el código de barras dentro del marco
          </Text>
        </View>

        {/* Panel inferior: fallback manual */}
        <View
          style={[
            styles.bottomPanel,
            { backgroundColor: "rgba(0,0,0,0.72)" },
          ]}
        >
          <Text style={styles.panelHint}>¿No funciona el escáner?</Text>
          <TouchableOpacity
            style={[
              styles.manualFallbackBtn,
              { borderColor: "rgba(255,255,255,0.35)" },
            ]}
            onPress={() => {
              setTorch(false);
              setError(null);
              scannedRef.current = false;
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
    padding: 24,
  },

  // Límite alcanzado
  limitCard: {
    padding: 28,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: "center",
    gap: 12,
    maxWidth: 320,
  },
  limitTitle: {
    fontSize: 18,
    fontFamily: "Inter_700Bold",
    textAlign: "center",
  },
  limitDesc: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    lineHeight: 20,
  },
  upgradeBtn: {
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 12,
    marginTop: 4,
  },
  upgradeBtnText: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
  },

  // Manual
  manualWrapper: {
    flex: 1,
    paddingHorizontal: 24,
  },
  backRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    marginBottom: 24,
  },
  backText: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
  },
  manualIconBox: {
    width: 60,
    height: 60,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  manualTitle: {
    fontSize: 24,
    fontFamily: "Inter_700Bold",
    marginBottom: 6,
  },
  manualSubtitle: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    lineHeight: 20,
    marginBottom: 24,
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
    height: 54,
    marginBottom: 6,
  },
  input: {
    flex: 1,
    fontSize: 20,
    fontFamily: "Inter_500Medium",
    letterSpacing: 1.5,
  },
  clearBtn: { padding: 4 },
  inputHint: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    marginBottom: 24,
    marginLeft: 4,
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

  // Cámara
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
  frame: { position: "relative" },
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
  panelHint: {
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
