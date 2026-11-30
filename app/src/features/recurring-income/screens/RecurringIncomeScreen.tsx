import React from "react";
import { ScrollView, StyleSheet, TextInput, TouchableOpacity, View } from "react-native";
import { myos } from "@design";
import { Screen, Header, Icon, Text } from "../../../components";
import { categoryRepository } from "../../../db/repositories/categoryRepository";
import { recurringIncomeRepository } from "../../../db/repositories/recurringIncomeRepository";
import { recurringIncomeService } from "../services/recurringIncomeService";

const FREQUENCIES = ["weekly", "monthly", "yearly"] as const;

export const RecurringIncomeScreen: React.FC = () => {
  const [items, setItems] = React.useState(() => recurringIncomeRepository.all());
  const [source, setSource] = React.useState("");
  const [amount, setAmount] = React.useState("");
  const [nextDate, setNextDate] = React.useState(new Date().toISOString().slice(0, 10));
  const [frequency, setFrequency] = React.useState<(typeof FREQUENCIES)[number]>("monthly");
  const [categoryId, setCategoryId] = React.useState<string | null>(null);

  const refresh = React.useCallback(() => setItems(recurringIncomeRepository.all()), []);
  const incomeCategories = categoryRepository.all().filter((category) => category.kind === "income");

  const add = () => {
    try {
      recurringIncomeService.save({
        source,
        amountMinor: Math.round(Number(amount || 0) * 100),
        frequency,
        nextDate,
        categoryId,
      });
      setSource("");
      setAmount("");
      refresh();
    } catch {
      // Invalid input is not persisted.
    }
  };

  return (
    <Screen style={[styles.screen, { backgroundColor: myos.bg }]} edges={["top", "bottom"]}>
      <Header title="Recurring income" subtitle="Planned deposits and salaries" />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.card}>
          <Text variant="bodyStrong" style={styles.sectionTitle}>
            New recurring income
          </Text>
          <TextInput
            value={source}
            onChangeText={setSource}
            placeholder="Source (e.g. Salary)"
            placeholderTextColor={myos.textMuted}
            style={styles.input}
          />
          <TextInput
            value={amount}
            onChangeText={setAmount}
            keyboardType="numeric"
            placeholder="Amount (KES)"
            placeholderTextColor={myos.textMuted}
            style={styles.input}
          />
          <TextInput
            value={nextDate}
            onChangeText={setNextDate}
            placeholder="YYYY-MM-DD"
            placeholderTextColor={myos.textMuted}
            style={styles.input}
          />

          <View style={styles.chipRow}>
            {FREQUENCIES.map((option) => (
              <TouchableOpacity
                key={option}
                style={[styles.chip, frequency === option && styles.chipActive]}
                onPress={() => setFrequency(option)}
              >
                <Text variant="caption" style={frequency === option ? styles.chipTextActive : styles.chipText}>
                  {option}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {incomeCategories.length > 0 ? (
            <View style={styles.chipRow}>
              {incomeCategories.map((category) => (
                <TouchableOpacity
                  key={category.id}
                  style={[styles.chip, categoryId === category.id && styles.chipActive]}
                  onPress={() => setCategoryId(categoryId === category.id ? null : category.id)}
                >
                  <Text variant="caption" style={categoryId === category.id ? styles.chipTextActive : styles.chipText}>
                    {category.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          ) : null}

          <TouchableOpacity style={styles.primaryButton} onPress={add}>
            <Text variant="bodyStrong" style={styles.buttonText}>
              Add schedule
            </Text>
          </TouchableOpacity>
        </View>

        {items.length === 0 ? (
          <View style={styles.card}>
            <Text variant="body" color="textMuted">
              No recurring income scheduled.
            </Text>
          </View>
        ) : null}

        {items.map((item) => (
          <View key={item.id} style={styles.card}>
            <View style={styles.rowBetween}>
              <View style={{ flex: 1 }}>
                <Text variant="bodyStrong" style={styles.name}>
                  {item.source}
                </Text>
                <Text variant="caption" color="textMuted">
                  {`KES ${(item.amount_minor / 100).toLocaleString()} · ${item.frequency} · next ${item.next_date}`}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => {
                  recurringIncomeRepository.remove(item.id);
                  refresh();
                }}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Icon name="trash-outline" size={17} color={myos.danger} />
              </TouchableOpacity>
            </View>

            <View style={styles.editRow}>
              <TouchableOpacity
                style={styles.secondaryButton}
                onPress={() => {
                  recurringIncomeService.postOccurrence(item.id);
                  refresh();
                }}
              >
                <Text variant="caption" style={styles.secondaryText}>
                  Post now
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.secondaryButton}
                onPress={() => {
                  recurringIncomeRepository.save({
                    id: item.id,
                    source: item.source,
                    amountMinor: item.amount_minor,
                    currency: item.currency,
                    frequency: item.frequency,
                    nextDate: item.next_date,
                    categoryId: item.category_id,
                    note: item.note,
                    enabled: item.enabled !== 1,
                  });
                  refresh();
                }}
              >
                <Text variant="caption" style={styles.secondaryText}>
                  {item.enabled === 1 ? "Pause" : "Resume"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        ))}
      </ScrollView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16, gap: 12, paddingBottom: 40 },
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
  input: {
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
  buttonText: { color: "#FFFFFF", fontWeight: "700" },
  editRow: { flexDirection: "row", gap: 8 },
  secondaryButton: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: myos.accentWash,
    borderWidth: 1,
    borderColor: myos.accentBorder,
  },
  secondaryText: { color: myos.accent },
});
