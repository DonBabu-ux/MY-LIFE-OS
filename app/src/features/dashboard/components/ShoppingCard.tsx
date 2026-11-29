import React from "react";
import { StyleSheet, View } from "react-native";
import { myos } from "@design";
import type { DashboardData } from "../types";
import { AmbientGlow } from "./AmbientGlow";
import { Illustration } from "./Illustration";
import { PremiumCard } from "./PremiumCard";
import { BodyText, CardFooter, Pill, SectionHeader, Value } from "./SectionParts";

export type ShoppingCardProps = {
  data: DashboardData["shopping"];
  onPress: () => void;
};

export const ShoppingCard: React.FC<ShoppingCardProps> = ({ data, onPress }) => (
  <PremiumCard onPress={onPress}>
    <SectionHeader
      icon="cart-outline"
      title="Shopping Lists"
      right={<Pill label={`${data.openListCount} active`} tone="purple" />}
    />

    <View style={styles.contentRow}>
      <View style={styles.info}>
        <BodyText color={myos.textMuted}>Current active list</BodyText>
        <BodyText strong numberOfLines={1} style={styles.listName}>
          {data.nextList?.name ?? "No active list"}
        </BodyText>
        <BodyText color={myos.textSecondary}>
          {data.nextList
            ? `${data.nextList.itemsLeft} items left to buy`
            : "Create a list to start planning"}
        </BodyText>
        <View style={styles.totalBlock}>
          <BodyText color={myos.textMuted}>Estimated total</BodyText>
          <Value size={myos.font.cardValue + 2}>
            {`KES ${(data.estimatedTotalMinor / 100).toLocaleString()}`}
          </Value>
        </View>
      </View>

      <View style={styles.artColumn}>
        <AmbientGlow
          id="shoppingGlow"
          color={myos.pink}
          opacity={0.2}
          size={136}
          style={styles.glow}
        />
        <Illustration name="shoppingBag" size={100} style={styles.art} />
      </View>
    </View>

    <CardFooter
      left={`${data.openItemCount} pending items across all lists`}
      leftIcon="cart-outline"
      leftIconColor={myos.purple}
      action="View Lists"
      onPress={onPress}
    />
  </PremiumCard>
);

const styles = StyleSheet.create({
  contentRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  info: { flex: 1 },
  listName: { marginTop: 5 },
  totalBlock: { marginTop: 12 },
  artColumn: {
    width: 108,
    height: 112,
    position: "relative",
    alignItems: "flex-end",
    justifyContent: "center",
  },
  glow: {
    position: "absolute",
    right: -10,
    alignSelf: "center",
  },
  art: { zIndex: 1 },
});
