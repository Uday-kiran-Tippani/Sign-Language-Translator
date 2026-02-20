import { StyleSheet, View, Text, Pressable } from "react-native";
import Animated, { FadeInDown, FadeInUp } from "react-native-reanimated";
import { Ionicons } from "@expo/vector-icons";
import * as Speech from "expo-speech";
import * as Haptics from "expo-haptics";
import Colors from "@/constants/colors";
import { useApp } from "@/contexts/AppContext";
import { COMMON_SIGNS } from "@/lib/grammar";

interface SignCardProps {
  word: string;
  index: number;
  showDescription?: boolean;
}

export default function SignCard({ word, index, showDescription = true }: SignCardProps) {
  const { language } = useApp();
  const sign = COMMON_SIGNS[word];
  const description = sign ? (language === "ASL" ? sign.asl : sign.isl) : null;

  const speakWord = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    Speech.speak(word.toLowerCase(), { rate: 0.8, language: "en-US" });
  };

  return (
    <Animated.View entering={FadeInUp.delay(index * 80).duration(400)} style={styles.card}>
      <View style={styles.header}>
        <View style={[styles.badge, { backgroundColor: language === "ASL" ? Colors.asl + "20" : Colors.isl + "20" }]}>
          <Text style={[styles.badgeText, { color: language === "ASL" ? Colors.asl : Colors.isl }]}>
            {language}
          </Text>
        </View>
        <Pressable onPress={speakWord} style={styles.speakBtn} hitSlop={8}>
          <Ionicons name="volume-high" size={18} color={Colors.primary} />
        </Pressable>
      </View>
      <Text style={styles.word}>{word}</Text>
      {showDescription && description && (
        <Text style={styles.description}>{description}</Text>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surfaceLight,
    borderRadius: 16,
    padding: 16,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  speakBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.primary + "15",
    justifyContent: "center",
    alignItems: "center",
  },
  word: {
    fontSize: 28,
    fontWeight: "800",
    color: Colors.text,
    letterSpacing: 2,
    marginBottom: 6,
  },
  description: {
    fontSize: 14,
    color: Colors.textSecondary,
    lineHeight: 20,
  },
});
