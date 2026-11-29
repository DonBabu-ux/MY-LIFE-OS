import React from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from "react-native-svg";
import type { MyosGradientStop } from "@design";

export type GradientGlow = {
  color: string;
  opacity: number;
  x: string;
  y: string;
  radius?: string;
};

export type GradientSurfaceProps = {
  stops: readonly MyosGradientStop[];
  angle?: number;
  glows?: GradientGlow[];
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
};

const gradientCoords = (angle: number) => {
  const radians = (angle * Math.PI) / 180;
  const dx = Math.cos(radians) * 50;
  const dy = Math.sin(radians) * 50;
  return {
    x1: `${50 - dx}%`,
    y1: `${50 - dy}%`,
    x2: `${50 + dx}%`,
    y2: `${50 + dy}%`,
  };
};

/**
 * SVG-backed gradient surface. Works on Android, Web and in Jest without a
 * native gradient module. Gradient ids are per-instance so layered cards never
 * reuse one another's paint server.
 */
export const GradientSurface: React.FC<GradientSurfaceProps> = ({
  stops,
  angle = 145,
  glows = [],
  style,
  children,
}) => {
  const uid = React.useId().replace(/[^a-zA-Z0-9]/g, "");
  const linearId = `myosLinear${uid}`;
  const { x1, y1, x2, y2 } = gradientCoords(angle);

  return (
    <View style={[StyleSheet.absoluteFillObject, style]} pointerEvents="box-none">
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        style={StyleSheet.absoluteFillObject}
      >
        <Defs>
          <LinearGradient id={linearId} x1={x1} y1={y1} x2={x2} y2={y2}>
            {stops.map((stop, index) => (
              <Stop
                key={`${stop.offset}-${index}`}
                offset={stop.offset}
                stopColor={stop.color}
                stopOpacity={stop.opacity ?? 1}
              />
            ))}
          </LinearGradient>
          {glows.map((glow, index) => (
            <RadialGradient
              key={`glow-${index}`}
              id={`myosGlow${index}${uid}`}
              cx={glow.x}
              cy={glow.y}
              r={glow.radius ?? "65%"}
            >
              <Stop offset="0%" stopColor={glow.color} stopOpacity={glow.opacity} />
              <Stop offset="70%" stopColor={glow.color} stopOpacity={glow.opacity * 0.25} />
              <Stop offset="100%" stopColor={glow.color} stopOpacity={0} />
            </RadialGradient>
          ))}
        </Defs>
        <Rect x="0" y="0" width="100" height="100" fill={`url(#${linearId})`} />
        {glows.map((_, index) => (
          <Rect
            key={`glowRect-${index}`}
            x="0"
            y="0"
            width="100"
            height="100"
            fill={`url(#myosGlow${index}${uid})`}
          />
        ))}
      </Svg>
      {children}
    </View>
  );
};
