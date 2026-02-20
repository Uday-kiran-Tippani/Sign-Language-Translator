import { useState, useCallback, useRef, useEffect } from "react";
import { StyleSheet, View, Text, Pressable, Platform, TextInput, FlatList, Dimensions } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons, Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import * as Speech from "expo-speech";
import * as Haptics from "expo-haptics";
import Animated, { FadeIn, FadeInDown, FadeInUp, SlideInRight, SlideInLeft } from "react-native-reanimated";
import Colors from "@/constants/colors";
import LanguageToggle from "@/components/LanguageToggle";
import WaveformAnimation from "@/components/WaveformAnimation";
import HandVisualization from "@/components/HandVisualization";
import { useApp } from "@/contexts/AppContext";
import { transformToSignGrammar, getSignWords, COMMON_SIGNS } from "@/lib/grammar";

const SIGN_WORDS = Object.keys(COMMON_SIGNS);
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
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [isDetecting, setIsDetecting] = useState(false);
  const [activeTab, setActiveTab] = useState<"sign" | "voice">("voice");
  const flatListRef = useRef<FlatList>(null);
  const detectionInterval = useRef<ReturnType<typeof setInterval> | null>(null);
  const listenTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  useEffect(() => {
    return () => {
      if (detectionInterval.current) clearInterval(detectionInterval.current);
      if (listenTimeout.current) clearTimeout(listenTimeout.current);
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

  const simulateSignDetection = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    setIsDetecting(true);

    const detectedWords: string[] = [];
    let count = 0;
    const max = 2 + Math.floor(Math.random() * 3);

    detectionInterval.current = setInterval(() => {
      const word = SIGN_WORDS[Math.floor(Math.random() * SIGN_WORDS.length)];
      detectedWords.push(word);
      count++;
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

      if (count >= max) {
        if (detectionInterval.current) clearInterval(detectionInterval.current);
        setIsDetecting(false);
        const sentence = detectedWords.join(" ");
        addMessage({
          type: "sign",
          original: sentence,
          translated: sentence.toLowerCase(),
          signWords: detectedWords,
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
    }, 1500);
  }, [addMessage, addConversationEntry, language]);

  const stopDetection = useCallback(() => {
    if (detectionInterval.current) {
      clearInterval(detectionInterval.current);
      detectionInterval.current = null;
    }
    setIsDetecting(false);
  }, []);

  const simulateVoiceInput = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    setIsListening(true);

    const phrases = [
      "I am going to school",
      "What is your name",
      "Thank you for helping",
      "I want to learn",
      "How are you today",
      "Where do you live",
    ];

    listenTimeout.current = setTimeout(() => {
      const phrase = phrases[Math.floor(Math.random() * phrases.length)];
      setInputText(phrase);
      setIsListening(false);
      const grammar = transformToSignGrammar(phrase, language);
      const words = getSignWords(grammar);
      addMessage({
        type: "voice",
        original: phrase,
        translated: grammar,
        signWords: words,
      });
      addConversationEntry({
        type: "voice-to-sign",
        input: phrase,
        output: grammar,
        signGrammar: grammar,
        language,
      });
      setInputText("");
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }, 2500);
  }, [language, addMessage, addConversationEntry]);

  const stopListening = useCallback(() => {
    if (listenTimeout.current) {
      clearTimeout(listenTimeout.current);
      listenTimeout.current = null;
    }
    setIsListening(false);
  }, []);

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
            {isSign ? "Sign Input" : "Voice Input"}
          </Text>
          <Text style={styles.messageTime}>
            {new Date(item.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
          </Text>
        </View>

        <Text style={styles.messageOriginal}>{item.original}</Text>

        <View style={styles.translationDivider}>
          <View style={styles.dividerLine} />
          <Feather name={isSign ? "arrow-down" : "arrow-down"} size={12} color={Colors.textMuted} />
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
              Use sign detection or voice input to begin communicating
            </Text>
          </View>
        }
      />

      <View style={[styles.bottomControls, { paddingBottom: bottomPad + 12 }]}>
        {activeTab === "sign" ? (
          <View style={styles.signControls}>
            <HandVisualization isActive={isDetecting} color={Colors.primary} />
            <Pressable
              onPress={isDetecting ? stopDetection : simulateSignDetection}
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
                {isDetecting ? "Stop" : "Detect Signs"}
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
                  onPress={isListening ? stopListening : simulateVoiceInput}
                  style={[styles.voiceMicBtn, isListening && { backgroundColor: Colors.error }]}
                  hitSlop={8}
                >
                  <Ionicons name={isListening ? "stop" : "mic"} size={22} color={Colors.text} />
                </Pressable>
              )}
            </View>
            {isListening && (
              <Animated.View entering={FadeIn.duration(300)}>
                <WaveformAnimation isActive={true} color={Colors.accent} barCount={30} />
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
});
