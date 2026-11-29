import React from "react";
import {
  StyleSheet,
  TouchableOpacity,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { myos } from "@design";
import { GradientSurface } from "./GradientSurface";

export type PremiumCardProps = {
  children: React.ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  /** Adds a soft neon glow in the lower-right corner. */
  glow?: boolean;
};

export const PremiumCard: React.FC<PremiumCardProps> = ({
  children,
  onPress,
  style,
  contentStyle,
  glow = false,
}) => {
  const card = (
    <View style={[styles.card, style]}>
      <GradientSurface
        stops={myos.cardGradient}
        angle={145}
        glows={
          glow
            ? [
                {
                  color: myos.neonPink,
                  opacity: 0.18,
                  x: "88%",
                  y: "88%",
                  radius: "58%",
                },
              ]
            : []
        }
      />
      <View style={[styles.content, contentStyle]}>{children}</View>
    </View>
  );

  if (!onPress) return card;

  return (
    <TouchableOpacity activeOpacity={0.94} onPress={onPress}>
      {card}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: myos.radius.card,
    borderWidth: 1,
    borderColor: myos.border,
    backgroundColor: myos.surface,
    overflow: "hidden",
    shadowColor: "#000000",
    shadowOpacity: 0.32,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 8,
  },
  content: {
    padding: 18,
  },
});
