import React from "react";
import { ScrollView, StyleSheet, TextInput, TouchableOpacity, View } from "react-native";
import { myos } from "@design";
import { Screen, Header, Icon, Text } from "../../../components";
import { savingsRepository } from "../../../db/repositories/savingsRepository";
import { savingsService } from "../services/savingsService";

export const SavingsScreen: React.FC = () => {
  const [goals, setGoals] = React.useState(() => savingsRepository.all());
  const [title, setTitle] = React.useState("");
  const [target, setTarget] = React.useState("");
  const [contributions, setContributions] = React.useState<Record<string, string>>({});

  const refresh = React.useCallback(() => {
    setGoals(savingsRepository.all());
  }, []);

  const addGoal = () => {
    try {
      savingsService.createGoal({ title, targetMinor: Math.round(Number(target || 0) * 100) });
      setTitle("");
      setTarget("");
      refresh();
    } catch {
      // Invalid input is simply not persisted.
    }
  };

  const contribute = (goalId: string) => {
    try {
      savingsService.contribute({
        goalId,
        amountMinor: Math.round(Number(contributions[goalId] ?? 0) * 100),
      });
      setContributions((prev) => ({ ...prev, [goalId]: "" }));
      refresh();
    } catch {
      // Invalid input is simply not persisted.
    }
  };

  const totalTarget = goals.reduce((sum, goal) => sum + goal.target_value, 0);
  const totalSaved = goals.reduce((sum, goal) => sum + goal.current_value, 0);

  return (
    <Screen style={[styles.screen, { backgroundColor: myos.bg }]} edges={["top", "bottom"]}>
      <Header title="Savings" subtitle="Local goals and contributions" />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.summaryCard}>
          <Text variant="caption" color="textMuted">
            Total saved
          </Text>
          <Text variant="h2" style={styles.summaryValue}>
            KES {(totalSaved / 100).toLocaleString()}
          </Text>
          <Text variant="caption" color="textMuted">
            Across {goals.length} goal(s) · target KES {(totalTarget / 100).toLocaleString()}
          </Text>
        </View>

        <View style={styles.card}>
          <Text variant="bodyStrong" style={styles.sectionTitle}>
            New savings goal
          </Text>
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="Goal name"
            placeholderTextColor={myos.textMuted}
            style={styles.input}
          />
          <TextInput
            value={target}
            onChangeText={setTarget}
            keyboardType="numeric"
            placeholder="Target amount (KES)"
            placeholderTextColor={myos.textMuted}
            style={styles.input}
          />
          <TouchableOpacity style={styles.primaryButton} onPress={addGoal}>
            <Text variant="bodyStrong" style={styles.buttonText}>
              Add goal
            </Text>
          </TouchableOpacity>
        </View>

        {goals.length === 0 ? (
          <View style={styles.card}>
            <Text variant="body" color="textMuted">
              No savings goals yet.
            </Text>
          </View>
        ) : null}

        {goals.map((goal) => {
          const percent = goal.target_value > 0
            ? Math.min(100, Math.round((goal.current_value / goal.target_value) * 100))
            : 0;
          const history = savingsRepository.contributions(goal.id);
          return (
            <View key={goal.id} style={styles.card}>
              <View style={styles.rowBetween}>
                <View style={{ flex: 1 }}>
                  <Text variant="bodyStrong" style={styles.name}>
                    {goal.title}
                  </Text>
                  <Text variant="caption" color="textMuted">
                    KES {(goal.current_value / 100).toLocaleString()} of {(goal.target_value / 100).toLocaleString()}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => {
                    savingsRepository.removeGoal(goal.id);
                    refresh();
                  }}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Icon name="trash-outline" size={17} color={myos.danger} />
                </TouchableOpacity>
              </View>

              <View style={styles.track}>
                <View style={[styles.fill, { width: `${percent}%` }]} />
              </View>
              <Text variant="caption" color="textMuted">
                {percent}% complete · {history.length} contribution(s)
              </Text>

              <View style={styles.editRow}>
                <TextInput
                  value={contributions[goal.id] ?? ""}
                  onChangeText={(value) =>
                    setContributions((prev) => ({ ...prev, [goal.id]: value }))
                  }
                  keyboardType="numeric"
                  placeholder="Amount (KES)"
                  placeholderTextColor={myos.textMuted}
                  style={styles.input}
                />
                <TouchableOpacity style={styles.saveButton} onPress={() => contribute(goal.id)}>
                  <Text variant="caption" style={styles.buttonText}>
                    Add
                  </Text>
                </TouchableOpacity>
              </View>

              {history.slice(0, 3).map((entry) => (
                <View key={entry.id} style={styles.historyRow}>
                  <Text variant="caption" color="textMuted">
                    {new Date(entry.created_at).toLocaleDateString()}
                  </Text>
                  <Text variant="caption" style={styles.historyAmount}>
                    + KES {(entry.amount_minor / 100).toLocaleString()}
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
  track: { height: 6, borderRadius: 3, backgroundColor: myos.whiteWash, overflow: "hidden" },
  fill: { height: "100%", backgroundColor: myos.accent },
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
  historyAmount: { color: myos.success },
});
