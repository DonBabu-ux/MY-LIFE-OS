import React from "react";
import { ScrollView, StyleSheet, TextInput, TouchableOpacity, View } from "react-native";
import { myos } from "@design";
import { Screen, Header, Icon, Text } from "../../../components";
import { investmentRepository } from "../../../db/repositories/investmentRepository";
import type { InvestmentHistoryRow } from "../../../db/types";
import { investmentService } from "../services/investmentService";

const TYPES = ["stocks", "crypto", "funds", "bonds", "other"] as const;
const KINDS: Array<{ key: InvestmentHistoryRow["kind"]; label: string }> = [
  { key: "contribution", label: "Add" },
  { key: "withdrawal", label: "Withdraw" },
  { key: "valuation", label: "Value" },
];

export const InvestmentsScreen: React.FC = () => {
  const [items, setItems] = React.useState(() => investmentRepository.all());
  const [name, setName] = React.useState("");
  const [type, setType] = React.useState<(typeof TYPES)[number]>("stocks");
  const [amount, setAmount] = React.useState("");
  const [kinds, setKinds] = React.useState<Record<string, InvestmentHistoryRow["kind"]>>({});
  const [eventAmounts, setEventAmounts] = React.useState<Record<string, string>>({});

  const refresh = React.useCallback(() => setItems(investmentRepository.all()), []);

  const add = () => {
    try {
      investmentService.create({
        name,
        type,
        investedMinor: Math.round(Number(amount || 0) * 100),
      });
      setName("");
      setAmount("");
      refresh();
    } catch {
      // Invalid input is not persisted.
    }
  };

  const record = (id: string) => {
    try {
      investmentService.record({
        investmentId: id,
        kind: kinds[id] ?? "contribution",
        amountMinor: Math.round(Number(eventAmounts[id] ?? 0) * 100),
      });
      setEventAmounts((prev) => ({ ...prev, [id]: "" }));
      refresh();
    } catch {
      // Invalid input is not persisted.
    }
  };

  const invested = items.reduce((sum, item) => sum + item.invested_minor, 0);
  const current = items.reduce((sum, item) => sum + item.current_value_minor, 0);

  return (
    <Screen style={[styles.screen, { backgroundColor: myos.bg }]} edges={["top", "bottom"]}>
      <Header title="Investments" subtitle="Local portfolio tracking" />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.summaryCard}>
          <Text variant="caption" color="textMuted">
            Portfolio value
          </Text>
          <Text variant="h2" style={styles.summaryValue}>
            KES {(current / 100).toLocaleString()}
          </Text>
          <Text variant="caption" style={{ color: current >= invested ? myos.success : myos.danger }}>
            {`Invested KES ${(invested / 100).toLocaleString()} · ${current >= invested ? "+" : "−"}KES ${(Math.abs(current - invested) / 100).toLocaleString()}`}
          </Text>
        </View>

        <View style={styles.card}>
          <Text variant="bodyStrong" style={styles.sectionTitle}>
            Add holding
          </Text>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="Investment name"
            placeholderTextColor={myos.textMuted}
            style={styles.input}
          />
          <View style={styles.chipRow}>
            {TYPES.map((option) => (
              <TouchableOpacity
                key={option}
                style={[styles.chip, type === option && styles.chipActive]}
                onPress={() => setType(option)}
              >
                <Text variant="caption" style={type === option ? styles.chipTextActive : styles.chipText}>
                  {option}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          <TextInput
            value={amount}
            onChangeText={setAmount}
            keyboardType="numeric"
            placeholder="Amount invested (KES)"
            placeholderTextColor={myos.textMuted}
            style={styles.input}
          />
          <TouchableOpacity style={styles.primaryButton} onPress={add}>
            <Text variant="bodyStrong" style={styles.buttonText}>
              Add investment
            </Text>
          </TouchableOpacity>
        </View>

        {items.length === 0 ? (
          <View style={styles.card}>
            <Text variant="body" color="textMuted">
              No investments recorded.
            </Text>
          </View>
        ) : null}

        {items.map((item) => {
          const history = investmentRepository.history(item.id);
          return (
            <View key={item.id} style={styles.card}>
              <View style={styles.rowBetween}>
                <View style={{ flex: 1 }}>
                  <Text variant="bodyStrong" style={styles.name}>
                    {item.name}
                  </Text>
                  <Text variant="caption" color="textMuted">
                    {item.type} · invested {(item.invested_minor / 100).toLocaleString()} · value {(item.current_value_minor / 100).toLocaleString()}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => {
                    investmentRepository.remove(item.id);
                    refresh();
                  }}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Icon name="trash-outline" size={17} color={myos.danger} />
                </TouchableOpacity>
              </View>

              <View style={styles.chipRow}>
                {KINDS.map((option) => (
                  <TouchableOpacity
                    key={option.key}
                    style={[styles.chip, (kinds[item.id] ?? "contribution") === option.key && styles.chipActive]}
                    onPress={() => setKinds((prev) => ({ ...prev, [item.id]: option.key }))}
                  >
                    <Text
                      variant="caption"
                      style={
                        (kinds[item.id] ?? "contribution") === option.key
                          ? styles.chipTextActive
                          : styles.chipText
                      }
                    >
                      {option.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <View style={styles.editRow}>
                <TextInput
                  value={eventAmounts[item.id] ?? ""}
                  onChangeText={(value) =>
                    setEventAmounts((prev) => ({ ...prev, [item.id]: value }))
                  }
                  keyboardType="numeric"
                  placeholder="Amount (KES)"
                  placeholderTextColor={myos.textMuted}
                  style={styles.input}
                />
                <TouchableOpacity style={styles.saveButton} onPress={() => record(item.id)}>
                  <Text variant="caption" style={styles.buttonText}>
                    Save
                  </Text>
                </TouchableOpacity>
              </View>

              {history.slice(0, 3).map((entry) => (
                <View key={entry.id} style={styles.historyRow}>
                  <Text variant="caption" color="textMuted">
                    {entry.kind} · {new Date(entry.created_at).toLocaleDateString()}
                  </Text>
                  <Text variant="caption" style={styles.historyAmount}>
                    {(entry.amount_minor / 100).toLocaleString()}
                  </Text>
                </View>
              ))}
            </View>
          );
        })}
      </ScrollView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16, gap: 12, paddingBottom: 40 },
  summaryCard: {
    padding: 18,
    borderRadius: 20,
    gap: 4,
    backgroundColor: myos.surface,
    borderWidth: 1,
    borderColor: myos.accentBorder,
  },
  summaryValue: { color: myos.text },
  card: {
    padding: 16,
    borderRadius: 20,
    gap: 11,
    backgroundColor: myos.surface,
    borderWidth: 1,
    borderColor: myos.border,
  },
  sectionTitle: { color: myos.text },
  name: { color: myos.text },
  rowBetween: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: myos.surfaceAlt,
    borderWidth: 1,
    borderColor: myos.border,
  },
  chipActive: { backgroundColor: myos.accentWash, borderColor: myos.accentBorder },
  chipText: { color: myos.textMuted },
  chipTextActive: { color: myos.accent },
  editRow: { flexDirection: "row", gap: 8 },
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
  primaryButton: {
    alignItems: "center",
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: myos.accent,
  },
  saveButton: {
    paddingHorizontal: 18,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    backgroundColor: myos.accent,
  },
  buttonText: { color: "#FFFFFF", fontWeight: "700" },
  historyRow: { flexDirection: "row", justifyContent: "space-between" },
  historyAmount: { color: myos.accent },
});
