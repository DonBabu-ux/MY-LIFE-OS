import React from "react";
import { View } from "react-native";
import { useTheme } from "@design";

export type WaveformProps = {
  levels: number[];
  active: boolean;
};

const BAR_COUNT = 36;

export const Waveform: React.FC<WaveformProps> = ({ levels, active }) => {
  const theme = useTheme();
  const muted = theme.colors.borderStrong;
  const loud = theme.colors.accent;
  const recent = levels.slice(-BAR_COUNT);
  const bars = Array.from({ length: BAR_COUNT }, (_, index) => {
    const value = recent[index] ?? 0;
    return Math.max(theme.spacing.xs, Math.min(theme.spacing.xxxl, (value / 160) * theme.spacing.xxxl));
  });

  return (
    <View
      accessible
      accessibilityLabel={active ? "Live recording waveform" : "Recording waveform"}
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        minHeight: theme.spacing.xxxl,
        gap: theme.spacing.xxs,
      }}
    >
      {bars.map((height, index) => (
        <View
          key={index}
          style={{
            width: theme.spacing.xs,
            height,
            borderRadius: theme.spacing.xxs,
            backgroundColor: index >= bars.length - recent.length ? loud : muted,
          }}
        />
      ))}
    </View>
  );
};
