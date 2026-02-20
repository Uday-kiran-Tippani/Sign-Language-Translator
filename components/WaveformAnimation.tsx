import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withSequence,
  withTiming,
  withDelay,
} from "react-native-reanimated";
import Colors from "@/constants/colors";

interface WaveformAnimationProps {
  isActive: boolean;
  color?: string;
  barCount?: number;
}

function WaveBar({ index, isActive, color }: { index: number; isActive: boolean; color: string }) {
  const height = useSharedValue(8);

  useEffect(() => {
    if (isActive) {
      const maxH = 20 + Math.random() * 30;
      const minH = 5 + Math.random() * 8;
      const dur = 300 + Math.random() * 400;
      height.value = withDelay(
        index * 60,
        withRepeat(
          withSequence(
            withTiming(maxH, { duration: dur }),
            withTiming(minH, { duration: dur })
          ),
          -1,
          true
        )
      );
    } else {
      height.value = withTiming(8, { duration: 400 });
    }
  }, [isActive]);

  const animStyle = useAnimatedStyle(() => ({
    height: height.value,
  }));

  return (
    <Animated.View
      style={[
        styles.bar,
        { backgroundColor: isActive ? color : color + "40" },
        animStyle,
      ]}
    />
  );
}

export default function WaveformAnimation({ isActive, color = Colors.accent, barCount = 24 }: WaveformAnimationProps) {
  return (
    <View style={styles.container}>
      {Array.from({ length: barCount }).map((_, i) => (
        <WaveBar key={i} index={i} isActive={isActive} color={color} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
    height: 60,
  },
  bar: {
    width: 3,
    borderRadius: 2,
  },
});
