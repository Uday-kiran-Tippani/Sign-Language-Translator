import { StyleSheet, View, Text, Pressable, Platform, ScrollView } from "react-native";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons, MaterialCommunityIcons, Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import Animated, { FadeInDown, FadeInUp } from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import Colors from "@/constants/colors";
import LanguageToggle from "@/components/LanguageToggle";
import HandVisualization from "@/components/HandVisualization";
import { useApp } from "@/contexts/AppContext";

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { language, conversationHistory } = useApp();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  const navigateTo = (route: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    router.push(route as any);
  };

  return (
    <View style={[styles.container, { paddingTop: topPad }]}>
      <StatusBar style="light" />
      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomPad + 20 }]}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View entering={FadeInDown.duration(600)} style={styles.header}>
          <View style={styles.titleRow}>
            <View style={styles.logoContainer}>
              <MaterialCommunityIcons name="hand-wave" size={28} color={Colors.primary} />
            </View>
            <View>
              <Text style={styles.appName}>SignBridge</Text>
              <Text style={styles.subtitle}>Two-way sign language</Text>
            </View>
          </View>
          <LanguageToggle />
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(100).duration(600)} style={styles.heroSection}>
          <LinearGradient
            colors={[language === "ASL" ? Colors.asl + "12" : Colors.isl + "12", "transparent"]}
            style={styles.heroGradient}
          >
            <View style={styles.heroContent}>
              <View style={styles.heroTextContainer}>
                <Text style={styles.heroTitle}>
                  {language === "ASL" ? "American" : "Indian"}{"\n"}Sign Language
                </Text>
                <Text style={styles.heroDescription}>
                  {language === "ASL"
                    ? "Used by 500K+ people in North America. One-handed alphabet with distinct gestures."
                    : "Used by 5M+ people in India. Two-handed system with regional variations."}
                </Text>
                <View style={styles.statsRow}>
                  <View style={styles.statItem}>
                    <Text style={[styles.statValue, { color: language === "ASL" ? Colors.asl : Colors.isl }]}>26</Text>
                    <Text style={styles.statLabel}>Letters</Text>
                  </View>
                  <View style={styles.statDivider} />
                  <View style={styles.statItem}>
                    <Text style={[styles.statValue, { color: language === "ASL" ? Colors.asl : Colors.isl }]}>80+</Text>
                    <Text style={styles.statLabel}>Signs</Text>
                  </View>
                  <View style={styles.statDivider} />
                  <View style={styles.statItem}>
                    <Text style={[styles.statValue, { color: language === "ASL" ? Colors.asl : Colors.isl }]}>21</Text>
                    <Text style={styles.statLabel}>Landmarks</Text>
                  </View>
                </View>
              </View>
              <HandVisualization isActive={true} color={language === "ASL" ? Colors.asl : Colors.isl} />
            </View>
          </LinearGradient>
        </Animated.View>

        <View style={styles.modesContainer}>
          <Text style={styles.sectionTitle}>Communication Modes</Text>

          <Animated.View entering={FadeInUp.delay(200).duration(500)}>
            <Pressable
              onPress={() => navigateTo("/camera")}
              style={({ pressed }) => [styles.modeCard, pressed && styles.modeCardPressed]}
            >
              <LinearGradient
                colors={[Colors.primary + "15", Colors.primary + "05"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.modeGradient}
              >
                <View style={[styles.modeIconContainer, { backgroundColor: Colors.primary + "20" }]}>
                  <Ionicons name="camera" size={28} color={Colors.primary} />
                </View>
                <View style={styles.modeTextContainer}>
                  <Text style={styles.modeTitle}>Sign to Text</Text>
                  <Text style={styles.modeDescription}>
                    Point your camera at hand signs to recognize and translate them to text
                  </Text>
                </View>
                <Feather name="chevron-right" size={22} color={Colors.textMuted} />
              </LinearGradient>
            </Pressable>
          </Animated.View>

          <Animated.View entering={FadeInUp.delay(300).duration(500)}>
            <Pressable
              onPress={() => navigateTo("/voice")}
              style={({ pressed }) => [styles.modeCard, pressed && styles.modeCardPressed]}
            >
              <LinearGradient
                colors={[Colors.accent + "15", Colors.accent + "05"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.modeGradient}
              >
                <View style={[styles.modeIconContainer, { backgroundColor: Colors.accent + "20" }]}>
                  <Ionicons name="mic" size={28} color={Colors.accent} />
                </View>
                <View style={styles.modeTextContainer}>
                  <Text style={styles.modeTitle}>Voice to Sign</Text>
                  <Text style={styles.modeDescription}>
                    Speak into the microphone and see the translated sign language output
                  </Text>
                </View>
                <Feather name="chevron-right" size={22} color={Colors.textMuted} />
              </LinearGradient>
            </Pressable>
          </Animated.View>

          <Animated.View entering={FadeInUp.delay(400).duration(500)}>
            <Pressable
              onPress={() => navigateTo("/conversation")}
              style={({ pressed }) => [styles.modeCard, pressed && styles.modeCardPressed]}
            >
              <LinearGradient
                colors={["#FF647520", "#FF647508"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.modeGradient}
              >
                <View style={[styles.modeIconContainer, { backgroundColor: "#FF647520" }]}>
                  <Ionicons name="chatbubbles" size={28} color="#FF6475" />
                </View>
                <View style={styles.modeTextContainer}>
                  <Text style={styles.modeTitle}>Conversation</Text>
                  <Text style={styles.modeDescription}>
                    Two-way conversation mode combining sign recognition and voice input
                  </Text>
                </View>
                <Feather name="chevron-right" size={22} color={Colors.textMuted} />
              </LinearGradient>
            </Pressable>
          </Animated.View>
        </View>

        {conversationHistory.length > 0 && (
          <Animated.View entering={FadeInUp.delay(500).duration(500)} style={styles.recentSection}>
            <Text style={styles.sectionTitle}>Recent Activity</Text>
            {conversationHistory.slice(0, 3).map((entry) => (
              <View key={entry.id} style={styles.historyItem}>
                <View style={[styles.historyIcon, {
                  backgroundColor: entry.type === "sign-to-text" ? Colors.primary + "20" : Colors.accent + "20",
                }]}>
                  <Ionicons
                    name={entry.type === "sign-to-text" ? "hand-left" : "mic"}
                    size={16}
                    color={entry.type === "sign-to-text" ? Colors.primary : Colors.accent}
                  />
                </View>
                <View style={styles.historyTextContainer}>
                  <Text style={styles.historyOutput} numberOfLines={1}>{entry.output}</Text>
                  <Text style={styles.historyTime}>
                    {entry.language} {"\u00B7"} {new Date(entry.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  </Text>
                </View>
              </View>
            ))}
          </Animated.View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scrollContent: {
    paddingHorizontal: 20,
  },
  header: {
    paddingTop: 16,
    paddingBottom: 20,
    alignItems: "center",
    gap: 16,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  logoContainer: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: Colors.primary + "15",
    justifyContent: "center",
    alignItems: "center",
  },
  appName: {
    fontSize: 26,
    fontFamily: "SpaceGrotesk_700Bold",
    color: Colors.text,
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 13,
    fontFamily: "SpaceGrotesk_400Regular",
    color: Colors.textSecondary,
    marginTop: 1,
  },
  heroSection: {
    marginBottom: 28,
  },
  heroGradient: {
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: "hidden",
  },
  heroContent: {
    flexDirection: "row",
    alignItems: "center",
    padding: 20,
    gap: 8,
  },
  heroTextContainer: {
    flex: 1,
  },
  heroTitle: {
    fontSize: 22,
    fontFamily: "SpaceGrotesk_700Bold",
    color: Colors.text,
    lineHeight: 28,
    marginBottom: 8,
  },
  heroDescription: {
    fontSize: 13,
    fontFamily: "SpaceGrotesk_400Regular",
    color: Colors.textSecondary,
    lineHeight: 19,
    marginBottom: 14,
  },
  statsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  statItem: {
    alignItems: "center",
  },
  statValue: {
    fontSize: 20,
    fontFamily: "SpaceGrotesk_700Bold",
  },
  statLabel: {
    fontSize: 11,
    fontFamily: "SpaceGrotesk_400Regular",
    color: Colors.textMuted,
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    height: 28,
    backgroundColor: Colors.border,
  },
  modesContainer: {
    gap: 12,
  },
  sectionTitle: {
    fontSize: 17,
    fontFamily: "SpaceGrotesk_600SemiBold",
    color: Colors.text,
    marginBottom: 4,
    letterSpacing: -0.3,
  },
  modeCard: {
    borderRadius: 16,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: Colors.border,
  },
  modeCardPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.98 }],
  },
  modeGradient: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    gap: 14,
  },
  modeIconContainer: {
    width: 52,
    height: 52,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
  },
  modeTextContainer: {
    flex: 1,
  },
  modeTitle: {
    fontSize: 16,
    fontFamily: "SpaceGrotesk_600SemiBold",
    color: Colors.text,
    marginBottom: 3,
  },
  modeDescription: {
    fontSize: 12,
    fontFamily: "SpaceGrotesk_400Regular",
    color: Colors.textSecondary,
    lineHeight: 17,
  },
  recentSection: {
    marginTop: 28,
    gap: 8,
  },
  historyItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.surface,
    borderRadius: 12,
    padding: 14,
    gap: 12,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  historyIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
  },
  historyTextContainer: {
    flex: 1,
  },
  historyOutput: {
    fontSize: 14,
    fontFamily: "SpaceGrotesk_500Medium",
    color: Colors.text,
  },
  historyTime: {
    fontSize: 11,
    fontFamily: "SpaceGrotesk_400Regular",
    color: Colors.textMuted,
    marginTop: 2,
  },
});
