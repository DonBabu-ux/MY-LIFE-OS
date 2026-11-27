import React from "react";
import { View, type ViewProps, type ViewStyle } from "react-native";
import { useTheme } from "@design";

export type GlassIntensity = "subtle" | "regular" | "strong";

export type GlassCardProps = ViewProps & {
  intensity?: GlassIntensity;
  bordered?: boolean;
};

const withAlpha = (color: string, alpha: number): string => {
  if (!color.startsWith("#") || (color.length !== 7 && color.length !== 9)) {
    return color;
  }
  const hex = color.slice(1, 7);
  const value = Math.round(Math.max(0, Math.min(1, alpha)) * 255)
    .toString(16)
    .padStart(2, "0");
  return `#${hex}${value}`;
};

/**
 * Liquid-glass inspired surface. Uses layered translucency, theme-aware
 * borders and inner highlights. A native blur view can be substituted later
 * without changing call sites.
 */
export const GlassCard: React.FC<GlassCardProps> = ({
  intensity = "regular",
  bordered = true,
  style,
  children,
  ...rest
}) => {
  const theme = useTheme();
  const opacity = intensity === "strong" ? 0.82 : intensity === "subtle" ? 0.46 : 0.66;
  const borderOpacity = intensity === "strong" ? 0.34 : 0.22;

  return (
    <View
      {...rest}
      style={[
        {
          backgroundColor: withAlpha(theme.colors.surface, opacity),
          borderColor: withAlpha(
            theme.scheme === "dark" ? "#FFFFFF" : "#14161A",
            borderOpacity,
          ),
          borderWidth: bordered ? 1 : 0,
          borderRadius: theme.radii.xl,
          padding: theme.spacing.lg,
        },
        theme.shadows.e2 as ViewStyle,
        style,
      ]}
    >
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          top: 1,
          left: 16,
          right: 16,
          height: 1,
          backgroundColor: withAlpha(
            theme.scheme === "dark" ? "#FFFFFF" : "#FFFFFF",
            theme.scheme === "dark" ? 0.12 : 0.7,
          ),
        }}
      />
      {children}
    </View>
  );
};
