import React from "react";
import { View } from "react-native";
import { useTheme } from "@design";
import { Badge, Text } from "../../../components";
import type { AiAvailability } from "../../../services/ai/types";

export type AiStatusBannerProps = {
  title: string;
  capability: AiAvailability;
};

export const AiStatusBanner: React.FC<AiStatusBannerProps> = ({ title, capability }) => {
  const theme = useTheme();
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: theme.spacing.sm,
        padding: theme.spacing.md,
        borderRadius: theme.radii.md,
        backgroundColor: capability.available ? theme.colors.accentSubtle : theme.colors.surfaceAlt,
      }}
    >
      <Badge
        label={capability.available ? "Ready" : "Unavailable"}
        variant={capability.available ? "success" : "warning"}
        size="small"
      />
      <View style={{ flex: 1 }}>
        <Text variant="bodyStrong" color="text">
          {title}
        </Text>
        <Text variant="caption" color="textMuted">
          {capability.available
            ? capability.runtimeVersion ?? "Installed and available offline"
            : capability.reason ?? "This capability is not available in this build"}
        </Text>
      </View>
    </View>
  );
};
