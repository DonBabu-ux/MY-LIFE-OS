import React from "react";
import { StyleSheet, View } from "react-native";
import { myos } from "@design";
import type { DashboardData } from "../types";
import { AmbientGlow } from "./AmbientGlow";
import { Illustration } from "./Illustration";
import { PremiumCard } from "./PremiumCard";
import { BodyText, CardFooter, Pill, SectionHeader, Value } from "./SectionParts";

export type MoneySummaryCardProps = {
  data: DashboardData["money"];
  onPress: () => void;
};

export const MoneySummaryCard: React.FC<MoneySummaryCardProps> = ({ data, onPress }) => {
  const spent = `${data.currency} ${(data.spentTodayMinor / 100).toLocaleString()}`;
  const received = `+${data.currency} ${(data.receivedTodayMinor / 100).toLocaleString()}`;

  return (
    <PremiumCard onPress={onPress}>
      <SectionHeader
        icon="wallet-outline"
        title="Money"
        right={<Pill label="Today" tone="neutral" />}
      />

      <View style={styles.metricsRow}>
        <View style={styles.metricColumn}>
          <BodyText color={myos.textMuted}>Spent today</BodyText>
          <Value style={styles.amount}>{spent}</Value>
        </View>
        <View style={[styles.metricColumn, styles.rightMetric]}>
          <BodyText color={myos.textMuted}>Received</BodyText>
          <Value color={myos.success} size={myos.font.cardValue + 3} style={styles.amount}>
            {received}
          </Value>
        </View>
      </View>

      <View style={styles.artRow}>
        <AmbientGlow
          id="walletGlow"
          color={myos.pink}
          opacity={0.22}
          size={156}
          style={styles.glow}
        />
        <Illustration name="wallet" size={92} style={styles.art} />
      </View>

      <CardFooter
        left={`${data.recentTransactions.length} transactions today`}
        action="View Cashflow"
        onPress={onPress}
      />
    </PremiumCard>
  );
};

const styles = StyleSheet.create({
  metricsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
  },
  metricColumn: { flex: 1 },
  rightMetric: { alignItems: "flex-end" },
  amount: { marginTop: 5 },
  artRow: {
    position: "relative",
    height: 96,
    alignItems: "flex-end",
    justifyContent: "center",
  },
  glow: { position: "absolute", right: -8, bottom: -18 },
  art: { zIndex: 1, marginRight: 2 },
});
