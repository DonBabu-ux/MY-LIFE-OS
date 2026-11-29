import React from "react";
import {
  StyleSheet,
  TouchableOpacity,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { myos } from "@design";

export type PremiumCardProps = {
  children: React.ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
};

/**
 * Approved dark M.Y.O.S. card. No full-card gradients: the visible surface is
 * #15121D with a subtle border. Accent colour appears only in icons, small
 * borders and the self-contained lighting inside each SVG illustration.
 */
export const PremiumCard: React.FC<PremiumCardProps> = ({
  children,
  onPress,
  style,
  contentStyle,
}) => {
  const card = (
    <View style={[styles.card, style]}>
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
    padding: 20,
  },
});
