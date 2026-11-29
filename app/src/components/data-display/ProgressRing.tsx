import React from "react";
import { View, StyleSheet, type ViewStyle } from "react-native";
import Svg, { Circle, Defs, LinearGradient, Stop } from "react-native-svg";
import { useTheme } from "@design";
import { Text } from "../primitives/Text";

export type ProgressRingProps = {
  progress: number; // 0 to 1
  size?: number;
  strokeWidth?: number;
  color?: string;
  /** Optional two-stop gradient for the progress arc. */
  gradientColors?: [string, string];
  backgroundColor?: string;
  label?: string;
  showPercentText?: boolean;
  children?: React.ReactNode;
  style?: ViewStyle;
};

export const ProgressRing: React.FC<ProgressRingProps> = ({
  progress,
  size = 64,
  strokeWidth = 6,
  color,
  gradientColors,
  backgroundColor,
  label,
  showPercentText = false,
  children,
  style,
}) => {
  const theme = useTheme();
  const gradientId = `myosRing${React.useId().replace(/[^a-zA-Z0-9]/g, "")}`;

  const clampedProgress = Math.min(Math.max(progress, 0), 1);
  const strokeColor = color ?? theme.colors.accent;
  const trackColor = backgroundColor ?? theme.colors.border;

  const center = size / 2;
  const radius = center - strokeWidth;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - clampedProgress);

  return (
    <View style={[styles.container, { width: size, height: size }, style]}>
      <Svg width={size} height={size}>
        {gradientColors ? (
          <Defs>
            <LinearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
              <Stop offset="0%" stopColor={gradientColors[0]} />
              <Stop offset="100%" stopColor={gradientColors[1]} />
            </LinearGradient>
          </Defs>
        ) : null}
        {/* Track circle */}
        <Circle
          stroke={trackColor}
          cx={center}
          cy={center}
          r={radius}
          strokeWidth={strokeWidth}
          fill="none"
        />
        {/* Progress circle */}
        <Circle
          stroke={gradientColors ? `url(#${gradientId})` : strokeColor}
          cx={center}
          cy={center}
          r={radius}
          strokeWidth={strokeWidth}
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          fill="none"
          transform={`rotate(-90 ${center} ${center})`}
        />
      </Svg>

      <View style={styles.centerContent}>
        {children ? (
          children
        ) : showPercentText ? (
          <Text variant="captionStrong" color="text">
            {`${Math.round(clampedProgress * 100)}%`}
          </Text>
        ) : label ? (
          <Text variant="caption" color="textMuted">
            {label}
          </Text>
        ) : null}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    justifyContent: "center",
    alignItems: "center",
    position: "relative",
  },
  centerContent: {
    position: "absolute",
    justifyContent: "center",
    alignItems: "center",
  },
});
