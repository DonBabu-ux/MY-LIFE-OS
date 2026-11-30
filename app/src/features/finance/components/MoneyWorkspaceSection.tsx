import React from "react";
import { Alert, StyleSheet, TextInput, TouchableOpacity, View } from "react-native";
import { myos } from "@design";
import { Icon, Text } from "../../../components";
import { settingsRepository } from "../../../db/repositories/settingsRepository";
import { savingsRepository } from "../../../db/repositories/savingsRepository";

type Link = {
  icon: string;
  label: string;
  caption: string;
  onPress?: () => void;
  unavailable?: string;
};

export const MoneyWorkspaceSection: React.FC<{
  monthExpenseMinor: number;
  onNavigate: (route: string, params?: object) => void;
}> = ({ monthExpenseMinor, onNavigate }) => {
  const [budgetInput, setBudgetInput] = React.useState(() =>
    String(Number(settingsRepository.get("monthlyBudgetMinor", "0") ?? 0)),
  );
  const [budgetMinor, setBudgetMinor] = React.useState(() =>
    Number(settingsRepository.get("monthlyBudgetMinor", "0") ?? 0),
  );
  const savings = savingsRepository.summary();

  const links: Link[] = [
    { icon: "receipt-outline", label: "Transactions", caption: "All, incoming, outgoing, transfers", onPress: () => onNavigate("TransactionsList") },
    { icon: "today", label: "Budgets", caption: "Monthly and category tracking", onPress: () => onNavigate("Budgets") },
    { icon: "trending-up", label: "Cashflow", caption: "Money in, money out, net flow", unavailable: "The cashflow chart is on this page, below the workspace." },
    { icon: "wallet-outline", label: "Savings", caption: "Goals and contributions", onPress: () => onNavigate("Savings") },
    { icon: "briefcase-outline", label: "Investments", caption: "Portfolio tracking", onPress: () => onNavigate("Investments") },
    { icon: "arrow-down-circle-outline", label: "Recurring income", caption: "Salaries and planned deposits", onPress: () => onNavigate("RecurringIncome") },
    { icon: "document-outline", label: "Receipts", caption: "Scan and attach proof", onPress: () => onNavigate("ReceiptsList") },
  ];

  const saveBudget = () => {
    const value = Math.max(0, Math.round(Number(budgetInput || 0) * 100));
    settingsRepository.set("monthlyBudgetMinor", String(value));
    setBudgetMinor(value);
  };

  const used = budgetMinor > 0 ? Math.min(1, monthExpenseMinor / budgetMinor) : 0;
  const remaining = budgetMinor - monthExpenseMinor;

  return (
    <View style={styles.section}>
      <Text variant="captionStrong" color="textMuted" style={styles.sectionTitle}>
        MONEY WORKSPACE
      </Text>

      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Icon name="wallet-outline" size={18} color={myos.accent} />
          <Text variant="bodyStrong" style={styles.cardTitle}>
            Wallets & accounts
          </Text>
        </View>
        <WalletLine name="M-PESA" detail="No authorized balance source connected" tone="danger" />
        <WalletLine name="Cash wallet" detail="Tracked through local transactions" tone="success" />
        <WalletLine name="Other accounts" detail="Not connected" tone="muted" />
      </View>

      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Icon name="speedometer-outline" size={18} color={myos.accent} />
          <Text variant="bodyStrong" style={styles.cardTitle}>
            Monthly budget
          </Text>
        </View>
        <View style={styles.budgetRow}>
          <TextInput
            value={budgetInput}
            onChangeText={setBudgetInput}
            keyboardType="numeric"
            placeholder="0"
            placeholderTextColor={myos.textMuted}
            style={styles.input}
          />
          <Text variant="caption" color="textMuted">
            KES
          </Text>
          <TouchableOpacity onPress={saveBudget} style={styles.saveButton}>
            <Text variant="caption" style={styles.saveText}>
              Save
            </Text>
          </TouchableOpacity>
        </View>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${Math.round(used * 100)}%` }]} />
        </View>
        <Text variant="caption" color="textMuted" style={styles.budgetNote}>
          {budgetMinor > 0
            ? `${Math.round(used * 100)}% used · ${remaining >= 0 ? `${(remaining / 100).toLocaleString()} KES remaining` : `${(Math.abs(remaining) / 100).toLocaleString()} KES over budget`}`
            : "Set a monthly budget to track utilization."}
        </Text>
      </View>

      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Icon name="grid-outline" size={18} color={myos.accent} />
          <Text variant="bodyStrong" style={styles.cardTitle}>
            Financial tools
          </Text>
        </View>
        <View style={styles.linkGrid}>
          {links.map((link) => (
            <TouchableOpacity
              key={link.label}
              style={styles.link}
              onPress={() =>
                link.onPress
                  ? link.onPress()
                  : Alert.alert(link.label, link.unavailable ?? "Not available in this build.")
              }
            >
              <View style={styles.linkIcon}>
                <Icon name={link.icon} size={18} color={myos.accent} />
              </View>
              <Text variant="bodyStrong" style={styles.linkLabel}>
                {link.label}
              </Text>
              <Text variant="caption" color="textMuted" numberOfLines={2}>
                {link.caption}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Icon name="check-circle-outline" size={18} color={myos.accent} />
          <Text variant="bodyStrong" style={styles.cardTitle}>
            Savings
          </Text>
        </View>
        <Text variant="caption" color="textMuted">
          {savings.goalCount === 0
            ? "No savings goals recorded."
            : `${savings.goalCount} goal(s) · ${(savings.currentMinor / 100).toLocaleString()} of ${(savings.targetMinor / 100).toLocaleString()} KES saved`}
        </Text>
      </View>
    </View>
  );
};

const WalletLine: React.FC<{ name: string; detail: string; tone: "danger" | "success" | "muted" }> = ({
  name,
  detail,
  tone,
}) => (
  <View style={styles.walletRow}>
    <View style={[styles.walletDot, { backgroundColor: tone === "danger" ? myos.danger : tone === "success" ? myos.success : myos.textMuted }]} />
    <View style={{ flex: 1 }}>
      <Text variant="body" style={styles.walletName}>
        {name}
      </Text>
      <Text variant="caption" color="textMuted">
        {detail}
      </Text>
    </View>
  </View>
);

const styles = StyleSheet.create({
  section: { gap: 12, marginBottom: 18 },
  sectionTitle: { fontSize: 11, letterSpacing: 0.8 },
  card: {
    padding: 16,
    borderRadius: 20,
    gap: 10,
    backgroundColor: myos.surface,
    borderWidth: 1,
    borderColor: myos.border,
  },
  cardHeader: { flexDirection: "row", alignItems: "center", gap: 9 },
  cardTitle: { color: myos.text },
  walletRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 6 },
  walletDot: { width: 8, height: 8, borderRadius: 4 },
  walletName: { color: myos.text },
  budgetRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  input: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: myos.border,
    backgroundColor: myos.surfaceAlt,
    color: myos.text,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  saveButton: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: myos.accent,
  },
  saveText: { color: "#FFFFFF", fontWeight: "700" },
  track: { height: 6, borderRadius: 3, backgroundColor: myos.whiteWash, overflow: "hidden" },
  fill: { height: "100%", backgroundColor: myos.accent },
  budgetNote: { lineHeight: 17 },
  linkGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  link: {
    width: "47%",
    borderRadius: 16,
    padding: 12,
    gap: 5,
    backgroundColor: myos.surfaceAlt,
    borderWidth: 1,
    borderColor: myos.border,
  },
  linkIcon: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: myos.accentWash,
  },
  linkLabel: { color: myos.text },
});
