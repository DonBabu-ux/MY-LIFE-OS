import React from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";

export type AmbientGlowProps = {
  /** Stable SVG paint-server id when the same glow is rendered once per card. */
  id?: string;
  /** Solid hex colour. Alpha is applied via SVG stopOpacity, never rgba(). */
  color: string;
  opacity?: number;
  size?: number;
  style?: StyleProp<ViewStyle>;
};

/**
 * Small, soft radial light used only behind illustrations. It never paints a
 * whole card and fades to transparent at its edge.
 */
export const AmbientGlow: React.FC<AmbientGlowProps> = ({
  id,
  color,
  opacity = 0.2,
  size = 140,
  style,
}) => {
  const generated = React.useId().replace(/[^a-zA-Z0-9]/g, "");
  const gradientId = `myosAmbient${id ?? generated}`;

  return (
    <View
      pointerEvents="none"
      style={[styles.base, { width: size, height: size }, style]}
    >
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        style={StyleSheet.absoluteFillObject}
      >
        <Defs>
          <RadialGradient id={gradientId} cx="50%" cy="50%" r="50%">
            <Stop offset="0%" stopColor={color} stopOpacity={opacity} />
            <Stop offset="55%" stopColor={color} stopOpacity={opacity * 0.34} />
            <Stop offset="100%" stopColor={color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100" height="100" fill={`url(#${gradientId})`} />
      </Svg>
    </View>
  );
};

const styles = StyleSheet.create({
  base: {
    backgroundColor: "transparent",
  },
});
