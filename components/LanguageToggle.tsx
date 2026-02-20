import { Pressable, StyleSheet, View, Text } from "react-native";
import Animated, { useAnimatedStyle, withTiming, useSharedValue } from "react-native-reanimated";
import { useEffect } from "react";
import * as Haptics from "expo-haptics";
import Colors from "@/constants/colors";
import { useApp } from "@/contexts/AppContext";
import { SignLanguageType } from "@/lib/grammar";

export default function LanguageToggle() {
  const { language, setLanguage } = useApp();
  const slideX = useSharedValue(language === "ASL" ? 0 : 1);

  useEffect(() => {
    slideX.value = withTiming(language === "ASL" ? 0 : 1, { duration: 250 });
  }, [language]);

  const indicatorStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: slideX.value * 120 }],
  }));

  const handleToggle = (lang: SignLanguageType) => {
    if (lang !== language) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      setLanguage(lang);
    }
  };

  return (
    <View style={styles.container}>
      <Animated.View style={[styles.indicator, indicatorStyle, {
        backgroundColor: language === "ASL" ? Colors.asl : Colors.isl,
      }]} />
      <Pressable style={styles.option} onPress={() => handleToggle("ASL")}>
        <Text style={[styles.optionText, language === "ASL" && styles.activeText]}>ASL</Text>
      </Pressable>
      <Pressable style={styles.option} onPress={() => handleToggle("ISL")}>
        <Text style={[styles.optionText, language === "ISL" && styles.activeText]}>ISL</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    backgroundColor: Colors.surfaceLight,
    borderRadius: 12,
    padding: 3,
    width: 246,
    height: 44,
    position: "relative",
  },
  indicator: {
    position: "absolute",
    width: 120,
    height: 38,
    borderRadius: 10,
    top: 3,
    left: 3,
  },
  option: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    zIndex: 1,
  },
  optionText: {
    fontSize: 15,
    fontWeight: "600",
    color: Colors.textSecondary,
    letterSpacing: 1,
  },
  activeText: {
    color: Colors.background,
    fontWeight: "700",
  },
});
