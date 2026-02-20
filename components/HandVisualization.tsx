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

interface HandVisualizationProps {
  isActive: boolean;
  color?: string;
}

function LandmarkDot({ x, y, delay, isActive, color }: { x: number; y: number; delay: number; isActive: boolean; color: string }) {
  const scale = useSharedValue(0.5);
  const opacity = useSharedValue(0.3);

  useEffect(() => {
    if (isActive) {
      scale.value = withDelay(
        delay,
        withRepeat(
          withSequence(
            withTiming(1.2, { duration: 600 }),
            withTiming(0.8, { duration: 600 })
          ),
          -1,
          true
        )
      );
      opacity.value = withDelay(
        delay,
        withRepeat(
          withSequence(
            withTiming(1, { duration: 600 }),
            withTiming(0.5, { duration: 600 })
          ),
          -1,
          true
        )
      );
    } else {
      scale.value = withTiming(0.5, { duration: 300 });
      opacity.value = withTiming(0.3, { duration: 300 });
    }
  }, [isActive]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));

  return (
    <Animated.View
      style={[
        styles.dot,
        { left: x, top: y, backgroundColor: color },
        animStyle,
      ]}
    />
  );
}

const HAND_LANDMARKS = [
  { x: 75, y: 140 },
  { x: 70, y: 120 },
  { x: 62, y: 98 },
  { x: 50, y: 80 },
  { x: 40, y: 65 },
  { x: 80, y: 78 },
  { x: 82, y: 52 },
  { x: 83, y: 35 },
  { x: 84, y: 20 },
  { x: 95, y: 75 },
  { x: 100, y: 48 },
  { x: 102, y: 30 },
  { x: 103, y: 15 },
  { x: 110, y: 82 },
  { x: 115, y: 58 },
  { x: 117, y: 42 },
  { x: 118, y: 28 },
  { x: 122, y: 92 },
  { x: 128, y: 75 },
  { x: 132, y: 62 },
  { x: 134, y: 50 },
];

const CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [0, 9], [9, 10], [10, 11], [11, 12],
  [0, 13], [13, 14], [14, 15], [15, 16],
  [0, 17], [17, 18], [18, 19], [19, 20],
  [5, 9], [9, 13], [13, 17],
];

export default function HandVisualization({ isActive, color = Colors.primary }: HandVisualizationProps) {
  return (
    <View style={styles.container}>
      {CONNECTIONS.map(([a, b], i) => {
        const dx = HAND_LANDMARKS[b].x - HAND_LANDMARKS[a].x;
        const dy = HAND_LANDMARKS[b].y - HAND_LANDMARKS[a].y;
        const length = Math.sqrt(dx * dx + dy * dy);
        const angle = Math.atan2(dy, dx) * (180 / Math.PI);
        return (
          <View
            key={`line-${i}`}
            style={[
              styles.line,
              {
                left: HAND_LANDMARKS[a].x + 4,
                top: HAND_LANDMARKS[a].y + 4,
                width: length,
                backgroundColor: isActive ? color + "40" : color + "15",
                transform: [{ rotate: `${angle}deg` }],
              },
            ]}
          />
        );
      })}
      {HAND_LANDMARKS.map((point, i) => (
        <LandmarkDot
          key={`dot-${i}`}
          x={point.x}
          y={point.y}
          delay={i * 40}
          isActive={isActive}
          color={color}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: 180,
    height: 170,
    position: "relative",
  },
  dot: {
    position: "absolute",
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  line: {
    position: "absolute",
    height: 2,
    borderRadius: 1,
    transformOrigin: "left center",
  },
});
