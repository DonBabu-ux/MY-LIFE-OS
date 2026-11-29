import React from "react";
import {
  StyleSheet,
  Text as RNText,
  TouchableOpacity,
  View,
} from "react-native";
import { myos } from "@design";
import { Icon } from "../../../components";
import { PremiumCard } from "./PremiumCard";

export type QuickActionItem = {
  label: string;
  icon: string;
  onPress: () => void;
};

export type QuickActionsProps = {
  items: QuickActionItem[];
  onSeeAll?: () => void;
};

export const QuickActions: React.FC<QuickActionsProps> = ({ items, onSeeAll }) => (
  <PremiumCard style={styles.card}>
    <View style={styles.headingRow}>
      <View style={styles.headingLeft}>
        <View style={styles.boltBox}>
          <Icon name="flash" size={16} color={myos.accent} />
        </View>
        <RNText style={styles.heading}>Quick actions</RNText>
      </View>
      <TouchableOpacity
        activeOpacity={0.7}
        onPress={onSeeAll}
        disabled={!onSeeAll}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      >
        <RNText style={styles.seeAll}>See all</RNText>
      </TouchableOpacity>
    </View>

    <View style={styles.grid}>
      {items.map((item) => (
        <TouchableOpacity
          key={item.label}
          style={styles.item}
          activeOpacity={0.72}
          onPress={item.onPress}
          accessibilityLabel={item.label}
        >
          <View style={styles.iconBox}>
            <View style={styles.iconGlow} pointerEvents="none" />
            <Icon name={item.icon} size={21} color={myos.accentSecondary} />
          </View>
          <RNText style={styles.label}>{item.label}</RNText>
        </TouchableOpacity>
      ))}
    </View>
  </PremiumCard>
);

const styles = StyleSheet.create({
  card: {},
  headingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  headingLeft: { flexDirection: "row", alignItems: "center", gap: 10 },
  boltBox: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: myos.accentWash,
    borderWidth: 1,
    borderColor: myos.accentBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  heading: {
    color: myos.text,
    fontSize: myos.font.section,
    lineHeight: 25,
    fontWeight: "700",
    letterSpacing: -0.3,
  },
  seeAll: {
    color: myos.accentSecondary,
    fontSize: myos.font.support,
    fontWeight: "600",
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: 10,
  },
  item: {
    width: "22%",
    minWidth: 58,
    alignItems: "center",
    gap: 8,
    paddingVertical: 4,
  },
  iconBox: {
    width: 54,
    height: 54,
    borderRadius: myos.radius.element,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: myos.surfaceAlt,
    borderWidth: 1,
    borderColor: myos.accentBorder,
    shadowColor: myos.accent,
    shadowOpacity: 0.18,
    shadowRadius: 12,
    elevation: 5,
    overflow: "hidden",
  },
  iconGlow: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: myos.accentWash,
  },
  label: {
    color: myos.textSecondary,
    fontSize: 12,
    fontWeight: "500",
    textAlign: "center",
  },
});
