import { useState, useCallback, useRef, useEffect } from "react";
import { StyleSheet, View, Text, Pressable, Platform, TextInput, FlatList, Alert } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons, Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import { Audio } from "expo-av";
import * as Haptics from "expo-haptics";
import Animated, { FadeInDown, FadeInUp } from "react-native-reanimated";
import * as FileSystem from "expo-file-system";
import Colors from "@/constants/colors";
import LanguageToggle from "@/components/LanguageToggle";
import WaveformAnimation from "@/components/WaveformAnimation";
import SignCard from "@/components/SignCard";
import { useApp } from "@/contexts/AppContext";
import { transformToSignGrammar, getSignWords } from "@/lib/grammar";
import { getApiUrl } from "@/lib/query-client";

export default function VoiceScreen() {
  const insets = useSafeAreaInsets();
  const { language, addConversationEntry } = useApp();
  const [inputText, setInputText] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [signOutput, setSignOutput] = useState<string[]>([]);
  const [signGrammar, setSignGrammar] = useState("");
  const recordingRef = useRef<Audio.Recording | null>(null);
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  const SAMPLE_PHRASES = [
    "I am going to school",
    "What is your name",
    "I want to learn sign language",
    "Thank you for helping me",
    "Where do you live",
    "I love my family",
    "How are you today",
    "Please help me understand",
  ];

  useEffect(() => {
    return () => {
      if (recordingRef.current) {
        recordingRef.current.stopAndUnloadAsync().catch(() => {});
      }
    };
  }, []);

  const processText = useCallback((text: string) => {
    if (!text.trim()) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    const grammar = transformToSignGrammar(text, language);
    const words = getSignWords(grammar);

    setSignGrammar(grammar);
    setSignOutput(words);

    addConversationEntry({
      type: "voice-to-sign",
      input: text,
      output: grammar,
      signGrammar: grammar,
      language,
    });
  }, [language, addConversationEntry]);

  const startRecording = useCallback(async () => {
    try {
      const { status } = await Audio.requestPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Permission Required", "Microphone access is needed to record speech.");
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
      setSignOutput([]);
      setSignGrammar("");
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    } catch (error) {
      console.error("Failed to start recording:", error);
      Alert.alert("Recording Error", "Could not start recording. Please try again.");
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

      const base64Audio = await FileSystem.readAsStringAsync(uri, {
        encoding: FileSystem.EncodingType.Base64,
      });

      const apiUrl = getApiUrl();
      const response = await fetch(new URL("/api/transcribe", apiUrl).toString(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ audio: base64Audio }),
      });

      if (!response.ok) {
        throw new Error("Transcription failed");
      }

      const data = await response.json();
      const transcribedText = data.text || "";

      if (transcribedText.trim()) {
        setInputText(transcribedText);
        processText(transcribedText);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } else {
        Alert.alert("No Speech Detected", "Could not detect any speech. Please try again.");
      }
    } catch (error: any) {
      console.error("Transcription error:", error);
      Alert.alert(
        "Transcription Error", 
        error?.message || "Failed to transcribe audio. Please check your internet connection or backend configuration."
      );
    } finally {
      setIsTranscribing(false);
    }
  }, [processText]);

  const handleMicPress = useCallback(() => {
    if (isListening) {
      stopRecording();
    } else {
      startRecording();
    }
  }, [isListening, startRecording, stopRecording]);

  const handleSubmitText = useCallback(() => {
    processText(inputText);
  }, [inputText, processText]);

  const clearOutput = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSignOutput([]);
    setSignGrammar("");
    setInputText("");
  }, []);

  const renderSignCard = useCallback(({ item, index }: { item: string; index: number }) => (
    <SignCard word={item} index={index} />
  ), []);

  return (
    <View style={[styles.container, { paddingTop: topPad }]}>
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Ionicons name="chevron-back" size={28} color={Colors.text} />
        </Pressable>
        <Text style={styles.screenTitle}>Voice to Sign</Text>
        <LanguageToggle />
      </View>

      <View style={styles.inputSection}>
        <View style={styles.textInputContainer}>
          <TextInput
            style={styles.textInput}
            placeholder="Type or speak a sentence..."
            placeholderTextColor={Colors.textMuted}
            value={inputText}
            onChangeText={setInputText}
            onSubmitEditing={handleSubmitText}
            returnKeyType="done"
            multiline={false}
          />
          {inputText.length > 0 && (
            <Pressable onPress={handleSubmitText} style={styles.sendButton} hitSlop={8}>
              <Ionicons name="send" size={20} color={Colors.primary} />
            </Pressable>
          )}
        </View>

        <View style={styles.micSection}>
          <WaveformAnimation isActive={isListening} color={Colors.accent} barCount={20} />
          <Pressable
            onPress={handleMicPress}
            disabled={isTranscribing}
            style={({ pressed }) => [
              styles.micButton,
              isListening && styles.micButtonActive,
              isTranscribing && styles.micButtonTranscribing,
              pressed && { opacity: 0.85, transform: [{ scale: 0.95 }] },
            ]}
          >
            <Ionicons
              name={isTranscribing ? "hourglass" : isListening ? "stop" : "mic"}
              size={32}
              color={isListening || isTranscribing ? Colors.text : Colors.background}
            />
          </Pressable>
          <Text style={styles.micLabel}>
            {isTranscribing ? "Transcribing..." : isListening ? "Recording... Tap to stop" : "Tap to speak"}
          </Text>
        </View>
      </View>

      {signGrammar ? (
        <Animated.View entering={FadeInDown.duration(400)} style={styles.grammarContainer}>
          <View style={styles.grammarHeader}>
            <View>
              <Text style={styles.grammarLabel}>Original</Text>
              <Text style={styles.grammarOriginal}>{inputText}</Text>
            </View>
            <Feather name="arrow-down" size={18} color={Colors.textMuted} />
            <View>
              <Text style={styles.grammarLabel}>{language} Grammar</Text>
              <Text style={styles.grammarTransformed}>{signGrammar}</Text>
            </View>
          </View>
          <Pressable onPress={clearOutput} style={styles.clearBtn} hitSlop={8}>
            <Feather name="x" size={16} color={Colors.textMuted} />
          </Pressable>
        </Animated.View>
      ) : null}

      <FlatList
        data={signOutput}
        renderItem={renderSignCard}
        keyExtractor={(item, index) => `${item}-${index}`}
        contentContainerStyle={[styles.signList, { paddingBottom: bottomPad + 20 }]}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          !isListening && !isTranscribing ? (
            <Animated.View entering={FadeInUp.duration(500)} style={styles.emptyState}>
              <View style={styles.emptyIconContainer}>
                <MaterialCommunityIcons name="hand-wave" size={40} color={Colors.accent} />
              </View>
              <Text style={styles.emptyTitle}>Enter text or speak</Text>
              <Text style={styles.emptyDescription}>
                Type a sentence or tap the microphone to record your voice for real-time transcription
              </Text>

              <Text style={styles.suggestionsTitle}>Try these phrases:</Text>
              <View style={styles.suggestionsContainer}>
                {SAMPLE_PHRASES.slice(0, 4).map((phrase) => (
                  <Pressable
                    key={phrase}
                    onPress={() => {
                      setInputText(phrase);
                      processText(phrase);
                    }}
                    style={({ pressed }) => [
                      styles.suggestionChip,
                      pressed && { opacity: 0.7 },
                    ]}
                  >
                    <Text style={styles.suggestionText}>{phrase}</Text>
                  </Pressable>
                ))}
              </View>
            </Animated.View>
          ) : null
        }
      />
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
  inputSection: {
    paddingHorizontal: 20,
    gap: 16,
  },
  textInputContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.surfaceLight,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 16,
  },
  textInput: {
    flex: 1,
    fontSize: 15,
    fontFamily: "SpaceGrotesk_400Regular",
    color: Colors.text,
    paddingVertical: 14,
  },
  sendButton: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: Colors.primary + "15",
    justifyContent: "center",
    alignItems: "center",
  },
  micSection: {
    alignItems: "center",
    gap: 12,
  },
  micButton: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: Colors.accent,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: Colors.accent,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 8,
  },
  micButtonActive: {
    backgroundColor: Colors.error,
    shadowColor: Colors.error,
  },
  micButtonTranscribing: {
    backgroundColor: Colors.textMuted,
    shadowColor: Colors.textMuted,
  },
  micLabel: {
    fontSize: 13,
    fontFamily: "SpaceGrotesk_500Medium",
    color: Colors.textSecondary,
  },
  grammarContainer: {
    marginHorizontal: 20,
    marginTop: 16,
    backgroundColor: Colors.surfaceLight,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    position: "relative" as const,
  },
  grammarHeader: {
    gap: 10,
    paddingRight: 30,
  },
  grammarLabel: {
    fontSize: 11,
    fontFamily: "SpaceGrotesk_500Medium",
    color: Colors.textMuted,
    textTransform: "uppercase" as const,
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  grammarOriginal: {
    fontSize: 14,
    fontFamily: "SpaceGrotesk_400Regular",
    color: Colors.textSecondary,
  },
  grammarTransformed: {
    fontSize: 16,
    fontFamily: "SpaceGrotesk_700Bold",
    color: Colors.primary,
    letterSpacing: 1,
  },
  clearBtn: {
    position: "absolute" as const,
    top: 10,
    right: 10,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.surfaceHighlight,
    justifyContent: "center",
    alignItems: "center",
  },
  signList: {
    paddingHorizontal: 20,
    paddingTop: 16,
  },
  emptyState: {
    alignItems: "center",
    paddingTop: 30,
    paddingHorizontal: 20,
    gap: 10,
  },
  emptyIconContainer: {
    width: 72,
    height: 72,
    borderRadius: 20,
    backgroundColor: Colors.accent + "15",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 8,
  },
  emptyTitle: {
    fontSize: 18,
    fontFamily: "SpaceGrotesk_600SemiBold",
    color: Colors.text,
  },
  emptyDescription: {
    fontSize: 13,
    fontFamily: "SpaceGrotesk_400Regular",
    color: Colors.textSecondary,
    textAlign: "center",
    lineHeight: 19,
    marginBottom: 16,
  },
  suggestionsTitle: {
    fontSize: 13,
    fontFamily: "SpaceGrotesk_500Medium",
    color: Colors.textMuted,
    alignSelf: "flex-start",
    marginBottom: 6,
  },
  suggestionsContainer: {
    width: "100%",
    gap: 8,
  },
  suggestionChip: {
    backgroundColor: Colors.surfaceLight,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  suggestionText: {
    fontSize: 14,
    fontFamily: "SpaceGrotesk_400Regular",
    color: Colors.text,
  },
});
