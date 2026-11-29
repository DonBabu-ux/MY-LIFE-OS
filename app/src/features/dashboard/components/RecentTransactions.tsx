import React from "react";
import { StyleSheet, TouchableOpacity, View } from "react-native";
import { myos } from "@design";
import { Icon } from "../../../components";
import type { DashboardData } from "../types";
import { PremiumCard } from "./PremiumCard";
import { BodyText } from "./SectionParts";

export type RecentTransactionsProps = {
  transactions: DashboardData["money"]["recentTransactions"];
  currency: string;
  onTransaction: (id: string) => void;
  onViewAll: () => void;
};

export const RecentTransactions: React.FC<RecentTransactionsProps> = ({
  transactions,
  currency,
  onTransaction,
  onViewAll,
}) => (
  <PremiumCard>
    <View style={styles.headingRow}>
      <BodyText strong style={styles.heading}>
        Recent transactions
      </BodyText>
      <TouchableOpacity activeOpacity={0.7} onPress={onViewAll} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
        <BodyText color={myos.accent}>View all →</BodyText>
      </TouchableOpacity>
    </View>

    {transactions.length === 0 ? (
      <BodyText color={myos.textMuted} style={styles.empty}>
        No transactions recorded yet.
      </BodyText>
    ) : (
      transactions.map((tx) => (
        <TouchableOpacity
          key={tx.id}
          activeOpacity={0.8}
          onPress={() => onTransaction(tx.id)}
          style={styles.row}
        >
          <View
            style={[
              styles.txIcon,
              { backgroundColor: tx.type === "income" ? "rgba(53,201,145,0.12)" : "rgba(229,109,120,0.10)" },
            ]}
          >
            <Icon
              name={tx.type === "income" ? "arrow-down-circle-outline" : "arrow-up-circle-outline"}
              size={18}
              color={tx.type === "income" ? myos.success : myos.danger}
            />
          </View>

          <View style={styles.copy}>
            <BodyText strong numberOfLines={1}>
              {tx.merchant}
            </BodyText>
            <BodyText color={myos.textMuted} numberOfLines={1}>
              {[tx.category === "Uncategorized" ? "Uncategorized" : tx.category, tx.description, dateLabel(tx.date), tx.time]
                .filter(Boolean)
                .join(" · ")}
            </BodyText>
          </View>

          <View style={styles.amountCol}>
            <BodyText
              strong
              style={[styles.amount, { color: tx.type === "income" ? myos.success : myos.danger }]}
            >
              {tx.type === "income" ? "+" : "−"}
              {currency} {(tx.amountMinor / 100).toLocaleString()}
            </BodyText>
            {tx.categoryId ? null : (
              <BodyText color={myos.accent} style={styles.categorize}>
                Categorize
              </BodyText>
            )}
          </View>
        </TouchableOpacity>
      ))
    )}
  </PremiumCard>
);

const dateLabel = (iso: string): string => {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString(undefined, { day: "numeric", month: "short" });
};

const styles = StyleSheet.create({
  headingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  heading: { fontSize: 16 },
  empty: { paddingVertical: 14 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: myos.divider,
  },
  txIcon: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  copy: { flex: 1, gap: 2 },
  amountCol: { alignItems: "flex-end", gap: 2 },
  amount: { fontSize: 14 },
  categorize: { fontSize: 11 },
});
