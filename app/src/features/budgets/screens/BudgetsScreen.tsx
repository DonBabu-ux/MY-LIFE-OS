import React from "react";
import { ScrollView, StyleSheet, TextInput, TouchableOpacity, View } from "react-native";
import { myos } from "@design";
import { Screen, Header, Icon, Text } from "../../../components";
import { categoryRepository } from "../../../db/repositories/categoryRepository";
import { budgetRepository } from "../../../db/repositories/budgetRepository";
import { loadBudgetStatuses, type BudgetStatus } from "../services/budgetService";

const monthRange = () => {
  const now = new Date();
  const start = `${now.toISOString().slice(0, 7)}-01`;
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 0)
    .toISOString()
    .slice(0, 10);
  return { start, end };
};

export const BudgetsScreen: React.FC = () => {
  const [statuses, setStatuses] = React.useState<BudgetStatus[]>([]);
  const [drafts, setDrafts] = React.useState<Record<string, string>>({});

  const refresh = React.useCallback(() => {
    const categories = categoryRepository.all();
    const names = Object.fromEntries(categories.map((category) => [category.id, category.name]));
    const { start, end } = monthRange();
    const next = loadBudgetStatuses(start, end, names);
    setStatuses(next);
    setDrafts(
      Object.fromEntries(next.map((status) => [status.budget?.id ?? status.categoryId ?? "overall", String(Math.round(status.limitMinor / 100))])),
    );
  }, []);

  React.useEffect(() => {
    refresh();
  }, [refresh]);

  const categories = categoryRepository.all().filter((category) => category.kind === "expense");
  const budgetedIds = new Set(statuses.map((status) => status.categoryId).filter(Boolean));
  const unbudgeted = categories.filter((category) => !budgetedIds.has(category.id));

  const save = (status: BudgetStatus) => {
    const key = status.budget?.id ?? "overall";
    const amount = Math.max(0, Math.round(Number(drafts[key] ?? 0) * 100));
    budgetRepository.upsert({
      id: status.budget?.id,
      categoryId: status.categoryId,
      amountMinor: amount,
    });
    refresh();
  };

  const addCategoryBudget = (categoryId: string) => {
    budgetRepository.upsert({ categoryId, amountMinor: 0 });
    refresh();
  };

  return (
    <Screen style={[styles.screen, { backgroundColor: myos.bg }]} edges={["top", "bottom"]}>
      <Header title="Budgets" subtitle="Monthly spending limits" />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text variant="caption" color="textMuted" style={styles.intro}>
          Limits are calculated from real local transactions for the current month.
        </Text>

        {statuses.length === 0 ? (
          <View style={styles.card}>
            <Text variant="body" color="textMuted">
              No budgets yet. Add one below.
            </Text>
          </View>
        ) : null}

        {statuses.map((status) => {
          const key = status.budget?.id ?? "overall";
          const percent = Math.min(100, Math.round(status.percent * 100));
          return (
            <View key={key} style={styles.card}>
              <View style={styles.rowBetween}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text variant="bodyStrong" style={styles.name}>
                    {status.categoryName}
                  </Text>
                  <Text variant="caption" color="textMuted">
                    {`Spent ${(status.spentMinor / 100).toLocaleString()} of ${(status.limitMinor / 100).toLocaleString()} · ${status.historyCount} change(s)`}
                  </Text>
                </View>
                {status.overspent ? (
                  <Text variant="caption" style={{ color: myos.danger }}>
                    Over budget
                  </Text>
                ) : null}
              </View>

              <View style={styles.track}>
                <View
                  style={[
                    styles.fill,
                    { width: `${percent}%`, backgroundColor: status.overspent ? myos.danger : myos.accent },
                  ]}
                />
              </View>

              <View style={styles.editRow}>
                <TextInput
                  value={drafts[key] ?? "0"}
                  onChangeText={(value) => setDrafts((prev) => ({ ...prev, [key]: value }))}
                  keyboardType="numeric"
                  placeholder="0"
                  placeholderTextColor={myos.textMuted}
                  style={styles.input}
                />
                <TouchableOpacity style={styles.saveButton} onPress={() => save(status)}>
                  <Text variant="caption" style={styles.saveText}>
                    Save
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          );
        })}

        {unbudgeted.length > 0 ? (
          <View style={styles.card}>
            <Text variant="bodyStrong" style={{ color: myos.text, marginBottom: 10 }}>
              Add category budget
            </Text>
            <View style={styles.chipRow}>
              {unbudgeted.map((category) => (
                <TouchableOpacity
                  key={category.id}
                  style={styles.chip}
                  onPress={() => addCategoryBudget(category.id)}
                >
                  <Icon name="add" size={14} color={myos.accent} />
                  <Text variant="caption" style={styles.chipText}>
                    {category.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        ) : null}
      </ScrollView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16, gap: 12, paddingBottom: 40 },
  intro: { lineHeight: 18 },
  card: {
    padding: 16,
    borderRadius: 20,
    gap: 12,
    backgroundColor: myos.surface,
    borderWidth: 1,
    borderColor: myos.border,
  },
  rowBetween: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  name: { color: myos.text },
  track: { height: 6, borderRadius: 3, backgroundColor: myos.whiteWash, overflow: "hidden" },
  fill: { height: "100%", borderRadius: 3 },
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
  saveButton: {
    paddingHorizontal: 18,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    backgroundColor: myos.accent,
  },
  saveText: { color: "#FFFFFF", fontWeight: "700" },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: myos.accentWash,
    borderWidth: 1,
    borderColor: myos.accentBorder,
  },
  chipText: { color: myos.accent },
});
