import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { GlassCard, Icon, Text } from "../../../components";

type Props = {
  icon: string;
  label: string;
  subtitle: string;
  color: string;
  onPress: () => void;
};

export const OfficeQuickAction: React.FC<Props> = ({ icon, label, subtitle, color, onPress }) => (
  <Pressable onPress={onPress} style={styles.wrap} accessibilityRole="button" accessibilityLabel={label}>
    <GlassCard intensity="regular" style={styles.card}>
      <View style={[styles.icon, { backgroundColor: `${color}20` }]}>
        <Icon name={icon as never} size={20} color={color} />
      </View>
      <Text variant="bodyStrong" numberOfLines={1}>{label}</Text>
      <Text variant="caption" color="textMuted" numberOfLines={1}>{subtitle}</Text>
    </GlassCard>
  </Pressable>
);

const styles = StyleSheet.create({
  wrap: { width: "48.5%" },
  card: { padding: 14, gap: 4 },
  icon: { width: 36, height: 36, borderRadius: 12, alignItems: "center", justifyContent: "center", marginBottom: 4 },
});
