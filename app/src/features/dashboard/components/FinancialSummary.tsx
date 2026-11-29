import React from "react";
import { StyleSheet, View } from "react-native";
import { myos } from "@design";
import { Icon } from "../../../components";
import type { DashboardData } from "../types";
import { PremiumCard } from "./PremiumCard";
import { BodyText } from "./SectionParts";

export type FinancialSummaryProps = {
  money: DashboardData["money"];
};

export const FinancialSummary: React.FC<FinancialSummaryProps> = ({ money }) => {
  const amount = (minor: number) => `${money.currency} ${(minor / 100).toLocaleString()}`;

  return (
    <PremiumCard style={styles.card}>
      <View style={styles.row}>
        <View style={styles.tile}>
          <View style={[styles.iconBox, { backgroundColor: "rgba(53,201,145,0.12)" }]}>
            <Icon name="arrow-down-circle-outline" size={17} color={myos.success} />
          </View>
          <BodyText color={myos.textMuted}>Received</BodyText>
          <BodyText strong style={styles.value}>
            {amount(money.receivedTodayMinor)}
          </BodyText>
        </View>

        <View style={styles.separator} />

        <View style={styles.tile}>
          <View style={[styles.iconBox, { backgroundColor: "rgba(229,109,120,0.12)" }]}>
            <Icon name="arrow-up-circle-outline" size={17} color={myos.danger} />
          </View>
          <BodyText color={myos.textMuted}>Spent</BodyText>
          <BodyText strong style={styles.value}>
            {amount(money.spentTodayMinor)}
          </BodyText>
        </View>

        <View style={styles.separator} />

        <View style={styles.tile}>
          <View style={[styles.iconBox, { backgroundColor: myos.accentWash }]}>
            <Icon name="receipt-outline" size={17} color={myos.accent} />
          </View>
          <BodyText color={myos.textMuted}>Transactions</BodyText>
          <BodyText strong style={styles.value}>
            {money.transactionCountToday}
          </BodyText>
        </View>
      </View>
    </PremiumCard>
  );
};

const styles = StyleSheet.create({
  card: { paddingVertical: 16 },
  row: { flexDirection: "row", alignItems: "center" },
  tile: { flex: 1, alignItems: "center", gap: 5 },
  separator: { width: 1, height: 46, backgroundColor: myos.divider },
  iconBox: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  value: { fontSize: 15 },
});
