import React from "react";
import { View } from "react-native";
import { useTheme } from "@design";
import { Text } from "../../../components";

export type AiProgressProps = {
  label?: string;
  value: number;
};

/** Compact progress row used for downloads, transcription and generation. */
export const AiProgress: React.FC<AiProgressProps> = ({ label, value }) => {
  const theme = useTheme();
  const bounded = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <View style={{ gap: theme.spacing.xs }}>
      {label ? (
        <Text variant="caption" color="textMuted">
          {label} · {bounded}%
        </Text>
      ) : (
        <Text variant="caption" color="textMuted">{bounded}%</Text>
      )}
      <View
        style={{
          height: 6,
          borderRadius: theme.radii.pill,
          backgroundColor: theme.colors.surfaceAlt,
          overflow: "hidden",
        }}
      >
        <View
          style={{
            width: `${bounded}%`,
            height: "100%",
            borderRadius: theme.radii.pill,
            backgroundColor: theme.colors.accent,
          }}
        />
      </View>
    </View>
  );
};
