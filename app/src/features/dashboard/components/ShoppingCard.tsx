import React from "react";
import { StyleSheet, View } from "react-native";
import { myos } from "@design";
import type { DashboardData } from "../types";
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
      right={<Pill label={`${data.openListCount} active`} tone="lavender" />}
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
        <Illustration name="shoppingBag" size={112} style={styles.art} />
      </View>
    </View>

    <CardFooter
      left={`${data.openItemCount} pending items across all lists`}
      leftIcon="cart-outline"
      leftIconColor={myos.accentSecondary}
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
    width: 112,
    height: 112,
    alignItems: "flex-end",
    justifyContent: "center",
  },
  art: { zIndex: 1 },
});
