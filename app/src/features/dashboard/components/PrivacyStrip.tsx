import React from "react";
import { StyleSheet, Text as RNText, TouchableOpacity, View } from "react-native";
import { myos } from "@design";
import { Icon } from "../../../components";

export type PrivacyStripProps = {
  onPress?: () => void;
};

export const PrivacyStrip: React.FC<PrivacyStripProps> = ({ onPress }) => (
  <TouchableOpacity
    activeOpacity={onPress ? 0.85 : 1}
    onPress={onPress}
    disabled={!onPress}
    style={styles.strip}
    accessibilityLabel="Your data stays on this device. M.Y.O.S."
  >
    <Icon name="shield-checkmark-outline" size={17} color={myos.success} />
    <RNText style={styles.message} numberOfLines={1}>
      Your data stays on this device
    </RNText>
    <View style={styles.brandWrap}>
      <RNText style={styles.brand}>M.Y.O.S.</RNText>
      <Icon name="chevron-forward" size={13} color={myos.accentSecondary} />
    </View>
  </TouchableOpacity>
);

const styles = StyleSheet.create({
  strip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    marginHorizontal: 0,
    marginTop: 8,
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: 16,
    backgroundColor: myos.glass,
    borderWidth: 1,
    borderColor: myos.border,
    shadowColor: myos.accent,
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  message: {
    flex: 1,
    color: myos.textSecondary,
    fontSize: myos.font.support,
  },
  brandWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
  },
  brand: {
    color: myos.accent,
    fontSize: myos.font.support,
    fontWeight: "700",
    letterSpacing: 0.4,
  },
});
