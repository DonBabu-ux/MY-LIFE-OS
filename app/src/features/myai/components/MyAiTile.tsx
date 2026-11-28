import React from "react";
import { Pressable, View } from "react-native";
import { useTheme } from "@design";
import { Badge, GlassCard, Icon, Text } from "../../../components";

export type MyAiTileProps = {
  icon: string;
  title: string;
  description: string;
  badge?: string;
  onPress: () => void;
};

export const MyAiTile: React.FC<MyAiTileProps> = ({
  icon,
  title,
  description,
  badge,
  onPress,
}) => {
  const theme = useTheme();
  const iconSize = theme.spacing.giga / 2;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [{ opacity: pressed ? 0.85 : 1 }]}>
      <GlassCard
        intensity="regular"
        style={{
          gap: theme.spacing.sm,
          justifyContent: "flex-start",
          minHeight: theme.spacing.mega * 3,
        }}
      >
        <View
          style={{
            width: iconSize,
            height: iconSize,
            borderRadius: theme.radii.md,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: theme.colors.accentSubtle,
          }}
        >
          <Icon name={icon} size={theme.spacing.xl} color={theme.colors.accent} />
        </View>
        {badge ? <Badge label={badge} variant="accent" size="small" /> : null}
        <Text variant="h3" style={{ color: theme.colors.text }}>
          {title}
        </Text>
        <Text variant="caption" color="textMuted">
          {description}
        </Text>
      </GlassCard>
    </Pressable>
  );
};
