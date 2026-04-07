import { useState, useRef, useCallback, useEffect } from "react";
import { StyleSheet, View, Text, Pressable, Platform, ActivityIndicator, Alert } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons, Feather } from "@expo/vector-icons";
import * as Speech from "expo-speech";
import * as Haptics from "expo-haptics";
import Animated, { FadeIn, FadeInDown, SlideInDown } from "react-native-reanimated";
import Colors from "@/constants/colors";
import LanguageToggle from "@/components/LanguageToggle";
import HandVisualization from "@/components/HandVisualization";
import { useApp } from "@/contexts/AppContext";
import { COMMON_SIGNS } from "@/lib/grammar";
import { getApiUrl } from "@/lib/query-client";

export default function CameraScreen() {
  const insets = useSafeAreaInsets();
  const { language, addConversationEntry } = useApp();
  const [permission, requestPermission] = useCameraPermissions();
  const [isDetecting, setIsDetecting] = useState(false);
  const [detectedSigns, setDetectedSigns] = useState<string[]>([]);
  const [currentSign, setCurrentSign] = useState<string | null>(null);
  const [confidenceLevel, setConfidenceLevel] = useState(0);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const cameraRef = useRef<CameraView>(null);
  const detectionInterval = useRef<ReturnType<typeof setInterval> | null>(null);
  const isDetectingRef = useRef(false);
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  useEffect(() => {
    return () => {
      isDetectingRef.current = false;
      if (detectionInterval.current) clearInterval(detectionInterval.current);
      Speech.stop();
    };
  }, []);

  const captureAndRecognize = useCallback(async () => {
    if (!cameraRef.current || !isDetectingRef.current) return;

    try {
      setIsProcessing(true);
      const photo = await cameraRef.current.takePictureAsync({
        base64: true,
        quality: 0.3,
        skipProcessing: true,
      });

      if (!photo?.base64 || !isDetectingRef.current) {
        setIsProcessing(false);
        return;
      }

      const apiUrl = getApiUrl();
      const response = await fetch(new URL("/api/recognize-sign", apiUrl).toString(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          image: photo.base64,
          language,
        }),
      });

      if (!response.ok) throw new Error("Recognition failed");

      const data = await response.json();

      if (data.recognized && data.recognized.length > 0 && isDetectingRef.current) {
        const topSign = data.recognized[0];
        setCurrentSign(topSign.word);
        setConfidenceLevel(topSign.confidence);
        setDetectedSigns((prev) => {
          if (prev[prev.length - 1] !== topSign.word) {
            Speech.speak(topSign.word.toLowerCase(), {
              rate: 0.8,
              language: "en-US",
            });
            return [...prev, topSign.word].slice(-10);
          }
          return prev;
        });
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      }
    } catch (error) {
      console.error("Recognition error:", error);
    } finally {
      setIsProcessing(false);
    }
  }, [language]);

  const startDetection = useCallback(() => {
    if (Platform.OS === "web") {
      Alert.alert("Camera Required", "Sign detection requires a device camera. Please use the app on your mobile device.");
      return;
    }

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    setIsDetecting(true);
    isDetectingRef.current = true;
    setDetectedSigns([]);
    setCurrentSign(null);

    captureAndRecognize();
    detectionInterval.current = setInterval(() => {
      captureAndRecognize();
    }, 1500);
  }, [captureAndRecognize]);

  const stopDetection = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setIsDetecting(false);
    isDetectingRef.current = false;
    if (detectionInterval.current) {
      clearInterval(detectionInterval.current);
      detectionInterval.current = null;
    }

    if (detectedSigns.length > 0) {
      const output = detectedSigns.join(" ");
      addConversationEntry({
        type: "sign-to-text",
        input: "Camera capture",
        output,
        language,
      });
    }
  }, [detectedSigns, language, addConversationEntry]);

  const speakDetected = useCallback(() => {
    if (detectedSigns.length === 0) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setIsSpeaking(true);
    const text = detectedSigns.join(" ").toLowerCase();
    Speech.speak(text, {
      rate: 0.8,
      language: "en-US",
      onDone: () => setIsSpeaking(false),
      onStopped: () => setIsSpeaking(false),
    });
  }, [detectedSigns]);

  const clearDetected = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setDetectedSigns([]);
    setCurrentSign(null);
    setConfidenceLevel(0);
  }, []);

  if (!permission) {
    return (
      <View style={[styles.container, styles.centerContent]}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={[styles.container, styles.centerContent, { paddingTop: topPad }]}>
        <View style={styles.permissionContainer}>
          <View style={styles.permissionIconContainer}>
            <Ionicons name="camera" size={48} color={Colors.primary} />
          </View>
          <Text style={styles.permissionTitle}>Camera Access Required</Text>
          <Text style={styles.permissionDescription}>
            SignBridge needs camera access to detect and recognize hand signs in real-time using AI
          </Text>
          <Pressable
            onPress={requestPermission}
            style={({ pressed }) => [styles.permissionButton, pressed && { opacity: 0.8 }]}
          >
            <Text style={styles.permissionButtonText}>Grant Access</Text>
          </Pressable>
          <Pressable onPress={() => router.back()} style={styles.backLink}>
            <Text style={styles.backLinkText}>Go Back</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  const signInfo = currentSign ? COMMON_SIGNS[currentSign] : null;
  const signDescription = signInfo ? (language === "ASL" ? signInfo.asl : signInfo.isl) : null;

  return (
    <View style={[styles.container, { paddingTop: topPad }]}>
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Ionicons name="chevron-back" size={28} color={Colors.text} />
        </Pressable>
        <Text style={styles.screenTitle}>Sign to Text</Text>
        <LanguageToggle />
      </View>

      <View style={styles.cameraSection}>
        {Platform.OS !== "web" ? (
          <CameraView ref={cameraRef} style={styles.camera} facing="back">
            <View style={styles.cameraOverlay}>
              <View style={[styles.cornerTL, styles.corner]} />
              <View style={[styles.cornerTR, styles.corner]} />
              <View style={[styles.cornerBL, styles.corner]} />
              <View style={[styles.cornerBR, styles.corner]} />
              {isDetecting && (
                <Animated.View entering={FadeIn.duration(300)} style={styles.detectionIndicator}>
                  <View style={[styles.detectionDot, isProcessing && { backgroundColor: Colors.warning }]} />
                  <Text style={styles.detectionText}>
                    {isProcessing ? "Analyzing..." : "Detecting..."}
                  </Text>
                </Animated.View>
              )}
            </View>
          </CameraView>
        ) : (
          <View style={[styles.camera, styles.webCameraPlaceholder]}>
            <HandVisualization isActive={isDetecting} color={language === "ASL" ? Colors.asl : Colors.isl} />
            <Text style={styles.webCameraText}>
              Camera preview available on device - use Expo Go to scan QR code
            </Text>
          </View>
        )}
      </View>

      <Animated.View entering={SlideInDown.duration(500)} style={[styles.bottomPanel, { paddingBottom: bottomPad + 16 }]}>
        {currentSign && (
          <Animated.View entering={FadeInDown.duration(300)} style={styles.currentDetection}>
            <View style={styles.currentSignHeader}>
              <View style={[styles.confidenceBadge, {
                backgroundColor: confidenceLevel > 85 ? Colors.success + "20" : Colors.warning + "20",
              }]}>
                <Text style={[styles.confidenceText, {
                  color: confidenceLevel > 85 ? Colors.success : Colors.warning,
                }]}>
                  {confidenceLevel}%
                </Text>
              </View>
              <Text style={styles.currentSignLabel}>AI Detected</Text>
            </View>
            <Text style={styles.currentSignWord}>{currentSign}</Text>
            {signDescription && (
              <Text style={styles.currentSignDescription}>{signDescription}</Text>
            )}
          </Animated.View>
        )}

        {detectedSigns.length > 0 && (
          <View style={styles.sentenceContainer}>
            <View style={styles.sentenceHeader}>
              <Text style={styles.sentenceLabel}>Sentence</Text>
              <View style={styles.sentenceActions}>
                <Pressable onPress={speakDetected} hitSlop={8} style={styles.actionBtn}>
                  <Ionicons
                    name={isSpeaking ? "volume-high" : "volume-medium"}
                    size={18}
                    color={Colors.primary}
                  />
                </Pressable>
                <Pressable onPress={clearDetected} hitSlop={8} style={styles.actionBtn}>
                  <Feather name="trash-2" size={16} color={Colors.error} />
                </Pressable>
              </View>
            </View>
            <Text style={styles.sentenceText}>{detectedSigns.join(" ")}</Text>
          </View>
        )}

        <Pressable
          onPress={isDetecting ? stopDetection : startDetection}
          style={({ pressed }) => [
            styles.detectButton,
            isDetecting && styles.detectButtonActive,
            pressed && { opacity: 0.85, transform: [{ scale: 0.97 }] },
          ]}
        >
          <Ionicons
            name={isDetecting ? "stop" : "scan"}
            size={24}
            color={isDetecting ? Colors.text : Colors.background}
          />
          <Text style={[styles.detectButtonText, isDetecting && styles.detectButtonTextActive]}>
            {isDetecting ? "Stop Detection" : "Start AI Detection"}
          </Text>
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  centerContent: {
    justifyContent: "center",
    alignItems: "center",
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  screenTitle: {
    fontSize: 17,
    fontFamily: "SpaceGrotesk_600SemiBold",
    color: Colors.text,
  },
  cameraSection: {
    flex: 1,
    marginHorizontal: 16,
    borderRadius: 20,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: Colors.border,
  },
  camera: {
    flex: 1,
  },
  webCameraPlaceholder: {
    backgroundColor: Colors.surface,
    justifyContent: "center",
    alignItems: "center",
    gap: 16,
  },
  webCameraText: {
    fontSize: 14,
    fontFamily: "SpaceGrotesk_400Regular",
    color: Colors.textSecondary,
    textAlign: "center",
    paddingHorizontal: 20,
  },
  cameraOverlay: {
    flex: 1,
    padding: 24,
  },
  corner: {
    position: "absolute",
    width: 40,
    height: 40,
    borderColor: Colors.primary,
  },
  cornerTL: {
    top: 20,
    left: 20,
    borderTopWidth: 3,
    borderLeftWidth: 3,
    borderTopLeftRadius: 8,
  },
  cornerTR: {
    top: 20,
    right: 20,
    borderTopWidth: 3,
    borderRightWidth: 3,
    borderTopRightRadius: 8,
  },
  cornerBL: {
    bottom: 20,
    left: 20,
    borderBottomWidth: 3,
    borderLeftWidth: 3,
    borderBottomLeftRadius: 8,
  },
  cornerBR: {
    bottom: 20,
    right: 20,
    borderBottomWidth: 3,
    borderRightWidth: 3,
    borderBottomRightRadius: 8,
  },
  detectionIndicator: {
    position: "absolute",
    top: 24,
    left: 24,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.6)",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 6,
  },
  detectionDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.error,
  },
  detectionText: {
    fontSize: 12,
    fontFamily: "SpaceGrotesk_500Medium",
    color: Colors.text,
  },
  bottomPanel: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    gap: 14,
    borderTopWidth: 1,
    borderColor: Colors.border,
  },
  currentDetection: {
    backgroundColor: Colors.surfaceLight,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  currentSignHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 6,
  },
  confidenceBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  confidenceText: {
    fontSize: 12,
    fontFamily: "SpaceGrotesk_700Bold",
  },
  currentSignLabel: {
    fontSize: 12,
    fontFamily: "SpaceGrotesk_400Regular",
    color: Colors.textMuted,
  },
  currentSignWord: {
    fontSize: 32,
    fontFamily: "SpaceGrotesk_700Bold",
    color: Colors.text,
    letterSpacing: 2,
  },
  currentSignDescription: {
    fontSize: 13,
    fontFamily: "SpaceGrotesk_400Regular",
    color: Colors.textSecondary,
    marginTop: 4,
  },
  sentenceContainer: {
    backgroundColor: Colors.surfaceLight,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  sentenceHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  sentenceLabel: {
    fontSize: 12,
    fontFamily: "SpaceGrotesk_500Medium",
    color: Colors.textMuted,
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  sentenceActions: {
    flexDirection: "row",
    gap: 10,
  },
  actionBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: Colors.surfaceHighlight,
    justifyContent: "center",
    alignItems: "center",
  },
  sentenceText: {
    fontSize: 18,
    fontFamily: "SpaceGrotesk_600SemiBold",
    color: Colors.text,
    lineHeight: 26,
  },
  detectButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    backgroundColor: Colors.primary,
    borderRadius: 14,
    paddingVertical: 16,
  },
  detectButtonActive: {
    backgroundColor: Colors.error + "20",
    borderWidth: 1,
    borderColor: Colors.error + "40",
  },
  detectButtonText: {
    fontSize: 16,
    fontFamily: "SpaceGrotesk_600SemiBold",
    color: Colors.background,
  },
  detectButtonTextActive: {
    color: Colors.text,
  },
  permissionContainer: {
    alignItems: "center",
    paddingHorizontal: 40,
    gap: 16,
  },
  permissionIconContainer: {
    width: 88,
    height: 88,
    borderRadius: 24,
    backgroundColor: Colors.primary + "15",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 8,
  },
  permissionTitle: {
    fontSize: 22,
    fontFamily: "SpaceGrotesk_700Bold",
    color: Colors.text,
    textAlign: "center",
  },
  permissionDescription: {
    fontSize: 14,
    fontFamily: "SpaceGrotesk_400Regular",
    color: Colors.textSecondary,
    textAlign: "center",
    lineHeight: 21,
  },
  permissionButton: {
    backgroundColor: Colors.primary,
    borderRadius: 14,
    paddingVertical: 16,
    paddingHorizontal: 40,
    marginTop: 8,
  },
  permissionButtonText: {
    fontSize: 16,
    fontFamily: "SpaceGrotesk_600SemiBold",
    color: Colors.background,
  },
  backLink: {
    marginTop: 8,
  },
  backLinkText: {
    fontSize: 14,
    fontFamily: "SpaceGrotesk_500Medium",
    color: Colors.textSecondary,
  },
});
