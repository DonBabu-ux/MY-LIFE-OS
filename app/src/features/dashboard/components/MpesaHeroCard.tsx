import React from "react";
import { StyleSheet, View } from "react-native";
import { myos } from "@design";
import { Icon } from "../../../components";
import type { DashboardData } from "../types";
import { PremiumCard } from "./PremiumCard";
import { BodyText, Pill, Value } from "./SectionParts";

export type MpesaHeroCardProps = {
  mpesa: DashboardData["mpesa"];
  money: DashboardData["money"];
  onOpenMoney: () => void;
};

const formatMinor = (minor: number, currency: string): string =>
  `${currency} ${(minor / 100).toLocaleString()}`;

export const MpesaHeroCard: React.FC<MpesaHeroCardProps> = ({
  mpesa,
  money,
  onOpenMoney,
}) => {
  const budgetPercent = Math.round(money.monthlyBudgetSpentPercent * 100);
  const remaining = money.monthlyBudgetMinor - money.monthlySpentMinor;
  const hasBalance = mpesa.balanceMinor !== null;

  return (
    <PremiumCard onPress={onOpenMoney} style={styles.card}>
      <View style={styles.topRow}>
        <View style={styles.brandRow}>
          <View style={styles.brandIcon}>
            <Icon name="wallet-outline" size={20} color={myos.accent} />
          </View>
          <View>
            <BodyText strong>M-PESA</BodyText>
            <BodyText color={myos.textMuted}>Available balance</BodyText>
          </View>
        </View>
        <Pill
          label={hasBalance ? "Recorded" : "Not connected"}
          tone={hasBalance ? "accent" : "neutral"}
        />
      </View>

      {hasBalance ? (
        <>
          <Value style={styles.balance}>
            {formatMinor(mpesa.balanceMinor as number, money.currency)}
          </Value>
          <BodyText color={myos.textMuted} style={styles.staleNote}>
            {mpesa.updatedAt
              ? `Last recorded ${mpesa.updatedAt} · not a live balance`
              : "Locally recorded balance · not a live balance"}
          </BodyText>
        </>
      ) : (
        <>
          <Value size={myos.font.value - 3} color={myos.textSecondary} style={styles.balance}>
            Balance unavailable
          </Value>
          <BodyText color={myos.textMuted} style={styles.staleNote}>
            No authorized M-PESA account is connected. Amounts below come from local records only.
          </BodyText>
        </>
      )}

      <View style={styles.divider} />

      <View style={styles.budgetRow}>
        <View>
          <BodyText color={myos.textMuted}>Monthly spending</BodyText>
          <BodyText strong>{formatMinor(money.monthlySpentMinor, money.currency)}</BodyText>
        </View>
        <View style={styles.budgetRight}>
          <BodyText color={myos.textMuted}>Budget</BodyText>
          <BodyText strong>
            {money.monthlyBudgetMinor > 0
              ? formatMinor(money.monthlyBudgetMinor, money.currency)
              : "Not set"}
          </BodyText>
        </View>
      </View>

      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: `${Math.min(100, budgetPercent)}%` }]} />
      </View>
      <BodyText color={myos.textMuted} style={styles.progressNote}>
        {money.monthlyBudgetMinor > 0
          ? `${budgetPercent}% used · ${remaining >= 0 ? `${formatMinor(remaining, money.currency)} remaining` : `${formatMinor(Math.abs(remaining), money.currency)} over budget`}`
          : "Set a monthly budget on the Money page to track utilization."}
      </BodyText>

      <View style={styles.syncRow}>
        <View style={styles.syncDot} />
        <BodyText color={myos.textMuted}>
          Account sync: {hasBalance ? "last recorded value only" : "unavailable"}
        </BodyText>
      </View>
    </PremiumCard>
  );
};

const styles = StyleSheet.create({
  card: {
    borderColor: myos.accentBorder,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  brandRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  brandIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: myos.accentWash,
    borderWidth: 1,
    borderColor: myos.accentBorder,
  },
  balance: { marginTop: 16 },
  staleNote: { marginTop: 5, lineHeight: 17 },
  divider: {
    height: 1,
    backgroundColor: myos.divider,
    marginVertical: 16,
  },
  budgetRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
  },
  budgetRight: { alignItems: "flex-end" },
  progressTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: myos.whiteWash,
    marginTop: 12,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 3,
    backgroundColor: myos.accent,
  },
  progressNote: { marginTop: 8 },
  syncRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    marginTop: 12,
  },
  syncDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: myos.danger,
  },
});
