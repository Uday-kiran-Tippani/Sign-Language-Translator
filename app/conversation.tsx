import { useState, useCallback, useRef, useEffect } from "react";
import { StyleSheet, View, Text, Pressable, Platform, TextInput, FlatList, Dimensions, Alert } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { Audio } from "expo-av";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons, Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import * as Speech from "expo-speech";
import * as Haptics from "expo-haptics";
import * as FileSystem from "expo-file-system";
import Animated, { FadeIn, FadeInDown, SlideInRight, SlideInLeft } from "react-native-reanimated";
import Colors from "@/constants/colors";
import LanguageToggle from "@/components/LanguageToggle";
import WaveformAnimation from "@/components/WaveformAnimation";
import HandVisualization from "@/components/HandVisualization";
import { useApp } from "@/contexts/AppContext";
import { transformToSignGrammar, getSignWords } from "@/lib/grammar";
import { getApiUrl } from "@/lib/query-client";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

interface Message {
  id: string;
  type: "sign" | "voice";
  original: string;
  translated: string;
  signWords?: string[];
  timestamp: number;
}

export default function ConversationScreen() {
  const insets = useSafeAreaInsets();
  const { language, addConversationEntry } = useApp();
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isDetecting, setIsDetecting] = useState(false);
  const [isProcessingFrame, setIsProcessingFrame] = useState(false);
  const [activeTab, setActiveTab] = useState<"sign" | "voice">("voice");
  const flatListRef = useRef<FlatList>(null);
  const cameraRef = useRef<CameraView>(null);
  const detectionInterval = useRef<ReturnType<typeof setInterval> | null>(null);
  const isDetectingRef = useRef(false);
  const recordingRef = useRef<Audio.Recording | null>(null);
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  useEffect(() => {
    return () => {
      isDetectingRef.current = false;
      if (detectionInterval.current) clearInterval(detectionInterval.current);
      if (recordingRef.current) {
        recordingRef.current.stopAndUnloadAsync().catch(() => {});
      }
      Speech.stop();
    };
  }, []);

  const addMessage = useCallback((msg: Omit<Message, "id" | "timestamp">) => {
    const newMsg: Message = {
      ...msg,
      id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
      timestamp: Date.now(),
    };
    setMessages((prev) => [...prev, newMsg]);
    setTimeout(() => {
      flatListRef.current?.scrollToEnd({ animated: true });
    }, 100);
  }, []);

  const captureAndRecognize = useCallback(async () => {
    if (!cameraRef.current || !isDetectingRef.current) return;

    try {
      setIsProcessingFrame(true);
      const photo = await cameraRef.current.takePictureAsync({
        base64: true,
        quality: 0.3,
        skipProcessing: true,
      });

      if (!photo?.base64 || !isDetectingRef.current) {
        setIsProcessingFrame(false);
        return;
      }

      const apiUrl = getApiUrl();
      const response = await fetch(new URL("/api/recognize-sign", apiUrl).toString(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image: photo.base64, language }),
      });

      if (!response.ok) throw new Error("Recognition failed");

      const data = await response.json();

      if (data.recognized && data.recognized.length > 0 && isDetectingRef.current) {
        const sentence = data.recognized.map((r: any) => r.word).join(" ");
        addMessage({
          type: "sign",
          original: sentence,
          translated: sentence.toLowerCase(),
          signWords: data.recognized.map((r: any) => r.word),
        });
        addConversationEntry({
          type: "sign-to-text",
          input: "Camera capture",
          output: sentence,
          language,
        });
        Speech.speak(sentence.toLowerCase(), { rate: 0.8, language: "en-US" });
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
    } catch (error) {
      console.error("Sign recognition error:", error);
    } finally {
      setIsProcessingFrame(false);
    }
  }, [language, addMessage, addConversationEntry]);

  const startSignDetection = useCallback(async () => {
    if (Platform.OS === "web") {
      Alert.alert("Camera Required", "Sign detection requires a device camera.");
      return;
    }

    if (!cameraPermission?.granted) {
      const result = await requestCameraPermission();
      if (!result.granted) {
        Alert.alert("Permission Required", "Camera access is needed for sign detection.");
        return;
      }
    }

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    setIsDetecting(true);
    isDetectingRef.current = true;

    captureAndRecognize();
    detectionInterval.current = setInterval(() => {
      captureAndRecognize();
    }, 4000);
  }, [cameraPermission, requestCameraPermission, captureAndRecognize]);

  const stopDetection = useCallback(() => {
    isDetectingRef.current = false;
    if (detectionInterval.current) {
      clearInterval(detectionInterval.current);
      detectionInterval.current = null;
    }
    setIsDetecting(false);
  }, []);

  const startRecording = useCallback(async () => {
    try {
      const { status } = await Audio.requestPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Permission Required", "Microphone access is needed.");
        return;
      }

      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });

      const { recording } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY
      );

      recordingRef.current = recording;
      setIsListening(true);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    } catch (error) {
      console.error("Failed to start recording:", error);
      Alert.alert("Recording Error", "Could not start recording.");
    }
  }, []);

  const stopRecording = useCallback(async () => {
    if (!recordingRef.current) return;

    setIsListening(false);
    setIsTranscribing(true);

    try {
      await recordingRef.current.stopAndUnloadAsync();
      const uri = recordingRef.current.getURI();
      recordingRef.current = null;

      if (!uri) {
        setIsTranscribing(false);
        return;
      }

      await Audio.setAudioModeAsync({ allowsRecordingIOS: false });

      const base64Audio = await FileSystem.readAsStringAsync(uri, {
        encoding: FileSystem.EncodingType.Base64,
      });

      const apiUrl = getApiUrl();
      const response = await fetch(new URL("/api/transcribe", apiUrl).toString(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ audio: base64Audio }),
      });

      if (!response.ok) throw new Error("Transcription failed");

      const data = await response.json();
      const transcribedText = data.text || "";

      if (transcribedText.trim()) {
        const grammar = transformToSignGrammar(transcribedText, language);
        const words = getSignWords(grammar);
        addMessage({
          type: "voice",
          original: transcribedText,
          translated: grammar,
          signWords: words,
        });
        addConversationEntry({
          type: "voice-to-sign",
          input: transcribedText,
          output: grammar,
          signGrammar: grammar,
          language,
        });
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } else {
        Alert.alert("No Speech", "Could not detect speech. Try again.");
      }
    } catch (error) {
      console.error("Transcription error:", error);
      Alert.alert("Error", "Failed to transcribe audio.");
    } finally {
      setIsTranscribing(false);
    }
  }, [language, addMessage, addConversationEntry]);

  const handleMicPress = useCallback(() => {
    if (isListening) {
      stopRecording();
    } else {
      startRecording();
    }
  }, [isListening, startRecording, stopRecording]);

  const handleSubmitText = useCallback(() => {
    if (!inputText.trim()) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const grammar = transformToSignGrammar(inputText, language);
    const words = getSignWords(grammar);
    addMessage({
      type: "voice",
      original: inputText,
      translated: grammar,
      signWords: words,
    });
    addConversationEntry({
      type: "voice-to-sign",
      input: inputText,
      output: grammar,
      signGrammar: grammar,
      language,
    });
    setInputText("");
  }, [inputText, language, addMessage, addConversationEntry]);

  const renderMessage = useCallback(({ item }: { item: Message }) => {
    const isSign = item.type === "sign";
    return (
      <Animated.View
        entering={isSign ? SlideInLeft.duration(400) : SlideInRight.duration(400)}
        style={[
          styles.messageBubble,
          isSign ? styles.signMessage : styles.voiceMessage,
        ]}
      >
        <View style={styles.messageHeader}>
          <Ionicons
            name={isSign ? "hand-left" : "mic"}
            size={14}
            color={isSign ? Colors.primary : Colors.accent}
          />
          <Text style={[styles.messageType, {
            color: isSign ? Colors.primary : Colors.accent,
          }]}>
            {isSign ? "Sign Input (AI)" : "Voice Input"}
          </Text>
          <Text style={styles.messageTime}>
            {new Date(item.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
          </Text>
        </View>

        <Text style={styles.messageOriginal}>{item.original}</Text>

        <View style={styles.translationDivider}>
          <View style={styles.dividerLine} />
          <Feather name="arrow-down" size={12} color={Colors.textMuted} />
          <View style={styles.dividerLine} />
        </View>

        <Text style={[styles.messageTranslated, {
          color: isSign ? Colors.primary : Colors.accent,
        }]}>
          {item.translated}
        </Text>

        {item.signWords && item.signWords.length > 0 && (
          <View style={styles.signWordsRow}>
            {item.signWords.slice(0, 5).map((word, idx) => (
              <View key={`${word}-${idx}`} style={[styles.signWordChip, {
                backgroundColor: isSign ? Colors.primary + "15" : Colors.accent + "15",
              }]}>
                <Text style={[styles.signWordText, {
                  color: isSign ? Colors.primary : Colors.accent,
                }]}>
                  {word}
                </Text>
              </View>
            ))}
          </View>
        )}
      </Animated.View>
    );
  }, []);

  return (
    <View style={[styles.container, { paddingTop: topPad }]}>
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Ionicons name="chevron-back" size={28} color={Colors.text} />
        </Pressable>
        <Text style={styles.screenTitle}>Conversation</Text>
        <LanguageToggle />
      </View>

      <View style={styles.tabBar}>
        <Pressable
          onPress={() => { setActiveTab("sign"); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
          style={[styles.tab, activeTab === "sign" && styles.tabActive]}
        >
          <Ionicons name="hand-left" size={18} color={activeTab === "sign" ? Colors.primary : Colors.textMuted} />
          <Text style={[styles.tabText, activeTab === "sign" && { color: Colors.primary }]}>
            Sign Input
          </Text>
        </Pressable>
        <Pressable
          onPress={() => { setActiveTab("voice"); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
          style={[styles.tab, activeTab === "voice" && styles.tabActive]}
        >
          <Ionicons name="mic" size={18} color={activeTab === "voice" ? Colors.accent : Colors.textMuted} />
          <Text style={[styles.tabText, activeTab === "voice" && { color: Colors.accent }]}>
            Voice Input
          </Text>
        </Pressable>
      </View>

      {activeTab === "sign" && isDetecting && Platform.OS !== "web" && (
        <View style={styles.miniCameraContainer}>
          <CameraView ref={cameraRef} style={styles.miniCamera} facing="front" />
          {isProcessingFrame && (
            <View style={styles.miniCameraOverlay}>
              <Text style={styles.miniCameraText}>Analyzing...</Text>
            </View>
          )}
        </View>
      )}

      <FlatList
        ref={flatListRef}
        data={messages}
        renderItem={renderMessage}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.messageList}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <MaterialCommunityIcons name="message-text-outline" size={48} color={Colors.textMuted} />
            <Text style={styles.emptyTitle}>Start a conversation</Text>
            <Text style={styles.emptyDescription}>
              Use AI sign detection or voice recording to begin communicating
            </Text>
          </View>
        }
      />

      <View style={[styles.bottomControls, { paddingBottom: bottomPad + 12 }]}>
        {activeTab === "sign" ? (
          <View style={styles.signControls}>
            {!isDetecting && <HandVisualization isActive={false} color={Colors.primary} />}
            <Pressable
              onPress={isDetecting ? stopDetection : startSignDetection}
              style={({ pressed }) => [
                styles.controlButton,
                { backgroundColor: isDetecting ? Colors.error + "20" : Colors.primary },
                isDetecting && { borderWidth: 1, borderColor: Colors.error + "40" },
                pressed && { opacity: 0.85, transform: [{ scale: 0.97 }] },
              ]}
            >
              <Ionicons
                name={isDetecting ? "stop" : "scan"}
                size={22}
                color={isDetecting ? Colors.text : Colors.background}
              />
              <Text style={[styles.controlButtonText, isDetecting && { color: Colors.text }]}>
                {isDetecting ? "Stop" : "Start AI Detection"}
              </Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.voiceControls}>
            <View style={styles.voiceInputRow}>
              <TextInput
                style={styles.voiceTextInput}
                placeholder="Type a message..."
                placeholderTextColor={Colors.textMuted}
                value={inputText}
                onChangeText={setInputText}
                onSubmitEditing={handleSubmitText}
                returnKeyType="send"
              />
              {inputText.length > 0 ? (
                <Pressable onPress={handleSubmitText} style={styles.voiceSendBtn} hitSlop={8}>
                  <Ionicons name="send" size={20} color={Colors.accent} />
                </Pressable>
              ) : (
                <Pressable
                  onPress={isTranscribing ? undefined : handleMicPress}
                  disabled={isTranscribing}
                  style={[
                    styles.voiceMicBtn,
                    isListening && { backgroundColor: Colors.error },
                    isTranscribing && { backgroundColor: Colors.textMuted },
                  ]}
                  hitSlop={8}
                >
                  <Ionicons
                    name={isTranscribing ? "hourglass" : isListening ? "stop" : "mic"}
                    size={22}
                    color={Colors.text}
                  />
                </Pressable>
              )}
            </View>
            {isListening && (
              <Animated.View entering={FadeIn.duration(300)}>
                <WaveformAnimation isActive={true} color={Colors.accent} barCount={30} />
                <Text style={styles.recordingLabel}>Recording... Tap to stop</Text>
              </Animated.View>
            )}
            {isTranscribing && (
              <Animated.View entering={FadeIn.duration(300)}>
                <Text style={styles.recordingLabel}>Transcribing your speech...</Text>
              </Animated.View>
            )}
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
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
  tabBar: {
    flexDirection: "row",
    marginHorizontal: 16,
    backgroundColor: Colors.surface,
    borderRadius: 12,
    padding: 3,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  tab: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
  },
  tabActive: {
    backgroundColor: Colors.surfaceLight,
  },
  tabText: {
    fontSize: 13,
    fontFamily: "SpaceGrotesk_600SemiBold",
    color: Colors.textMuted,
  },
  miniCameraContainer: {
    marginHorizontal: 16,
    marginTop: 8,
    height: 120,
    borderRadius: 14,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: Colors.primary + "40",
  },
  miniCamera: {
    flex: 1,
  },
  miniCameraOverlay: {
    position: "absolute",
    top: 8,
    left: 8,
    backgroundColor: "rgba(0,0,0,0.6)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  miniCameraText: {
    fontSize: 11,
    fontFamily: "SpaceGrotesk_500Medium",
    color: Colors.text,
  },
  messageList: {
    paddingHorizontal: 16,
    paddingVertical: 16,
    flexGrow: 1,
  },
  messageBubble: {
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
    maxWidth: SCREEN_WIDTH * 0.85,
    borderWidth: 1,
  },
  signMessage: {
    backgroundColor: Colors.primary + "08",
    borderColor: Colors.primary + "20",
    alignSelf: "flex-start",
  },
  voiceMessage: {
    backgroundColor: Colors.accent + "08",
    borderColor: Colors.accent + "20",
    alignSelf: "flex-end",
  },
  messageHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 8,
  },
  messageType: {
    fontSize: 11,
    fontFamily: "SpaceGrotesk_600SemiBold",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  messageTime: {
    fontSize: 11,
    fontFamily: "SpaceGrotesk_400Regular",
    color: Colors.textMuted,
    marginLeft: "auto",
  },
  messageOriginal: {
    fontSize: 15,
    fontFamily: "SpaceGrotesk_500Medium",
    color: Colors.text,
    lineHeight: 22,
  },
  translationDivider: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginVertical: 8,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: Colors.border,
  },
  messageTranslated: {
    fontSize: 16,
    fontFamily: "SpaceGrotesk_700Bold",
    letterSpacing: 1,
    lineHeight: 24,
  },
  signWordsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 10,
  },
  signWordChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  signWordText: {
    fontSize: 12,
    fontFamily: "SpaceGrotesk_600SemiBold",
  },
  emptyState: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingTop: 80,
    gap: 10,
  },
  emptyTitle: {
    fontSize: 18,
    fontFamily: "SpaceGrotesk_600SemiBold",
    color: Colors.text,
    marginTop: 8,
  },
  emptyDescription: {
    fontSize: 13,
    fontFamily: "SpaceGrotesk_400Regular",
    color: Colors.textSecondary,
    textAlign: "center",
    paddingHorizontal: 40,
    lineHeight: 19,
  },
  bottomControls: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 16,
    borderTopWidth: 1,
    borderColor: Colors.border,
  },
  signControls: {
    alignItems: "center",
    gap: 14,
  },
  controlButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 14,
    paddingVertical: 14,
    width: "100%",
  },
  controlButtonText: {
    fontSize: 15,
    fontFamily: "SpaceGrotesk_600SemiBold",
    color: Colors.background,
  },
  voiceControls: {
    gap: 12,
  },
  voiceInputRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.surfaceLight,
    borderRadius: 14,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 8,
  },
  voiceTextInput: {
    flex: 1,
    fontSize: 15,
    fontFamily: "SpaceGrotesk_400Regular",
    color: Colors.text,
    paddingVertical: 12,
  },
  voiceSendBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: Colors.accent + "15",
    justifyContent: "center",
    alignItems: "center",
  },
  voiceMicBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: Colors.accent,
    justifyContent: "center",
    alignItems: "center",
  },
  recordingLabel: {
    fontSize: 12,
    fontFamily: "SpaceGrotesk_500Medium",
    color: Colors.textSecondary,
    textAlign: "center",
    marginTop: 4,
  },
});
