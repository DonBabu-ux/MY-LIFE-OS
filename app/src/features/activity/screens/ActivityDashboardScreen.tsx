import React from "react";
import { View, StyleSheet, ScrollView, Text, TouchableOpacity } from "react-native";
import { myos } from "@design";
import { Screen, Header, Card, Text as BaseText } from "../../../components";
import { activityRepository } from "../../../db/repositories/activityRepository";

type Mode = "daily" | "weekly" | "monthly";

const pad = (value: number) => String(value).padStart(2, "0");
const dayKey = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const addDays = (key: string, days: number) => {
  const date = new Date(`${key}T00:00:00`);
  date.setDate(date.getDate() + days);
  return dayKey(date);
};
const startOfWeek = (key: string) => {
  const date = new Date(`${key}T00:00:00`);
  const monday = (date.getDay() + 6) % 7;
  return addDays(key, -monday);
};

export const ActivityDashboardScreen: React.FC = () => {
  const [mode, setMode] = React.useState<Mode>("daily");
  const [selected, setSelected] = React.useState(dayKey(new Date()));
  const [records, setRecords] = React.useState(() => activityRepository.all());
  const [stepGoal, setStepGoal] = React.useState(10000);
  const [dailySteps, setDailySteps] = React.useState(0);

  const refresh = React.useCallback(() => setRecords(activityRepository.all()), []);

  const visibleRecords = React.useMemo(() => {
    if (mode === "daily") return records.filter((r) => r.bucket_date === selected);
    if (mode === "weekly") {
      const start = startOfWeek(selected);
      const end = addDays(start, 6);
      return records.filter((r) => {
        const key = r.bucket_date;
        return key >= start && key <= end;
      });
    }
    const prefix = selected.slice(0, 7);
    return records.filter((r) => r.bucket_date.startsWith(prefix));
  }, [records, mode, selected]);

  const totalSteps = React.useMemo(
    () => visibleRecords.reduce((sum: number, r: any) => sum + r.steps, 0),
    [visibleRecords],
  );
  const totalDistance = React.useMemo(
    () => visibleRecords.reduce((sum: number, r: any) => sum + r.distance_m, 0),
    [visibleRecords],
  );

  const weeklyTrend = React.useMemo(() => {
    if (mode !== "weekly") return [];
    const start = startOfWeek(selected);
    const end = addDays(start, 6);
    const days: number[] = [];
    for (let i = 0; i <= 6; i++) {
      const key = addDays(start, i);
      const dayRecords = records.filter((r: any) => r.bucket_date === key);
      days.push(dayRecords.reduce((s: number, r: any) => s + r.steps, 0));
    }
    return days;
  }, [records, mode, selected]);

  return (
    <Screen style={{ flex: 1, backgroundColor: myos.bg }} edges={["top", "bottom"]}>
      <Header title="Activity" subtitle="Steps and movement" />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.summaryCard}>
          <BaseText variant="bodyStrong" style={styles.summaryTitle}>
            Daily Steps
          </BaseText>
          <BaseText variant="h2" style={styles.summaryValue}>
            {dailySteps}
          </BaseText>
          <BaseText variant="caption">
            / {stepGoal} goal
          </BaseText>
        </View>

        <View style={styles.chipRow}>
          {["daily", "weekly", "monthly"].map((option) => (
            <TouchableOpacity
              key={option}
              style={[styles.chip, mode === option && styles.chipActive]}
              onPress={() => setMode(option as Mode)}
            >
              <BaseText variant="caption">
                {option}
              </BaseText>
            </TouchableOpacity>
          ))}
        </View>

        {mode === "weekly" && (
          <View style={styles.grid}>
            {weeklyTrend.map((steps: number, i: number) => (
              <View key={i} style={styles.gridCell}>
                <BaseText variant="caption">
                  {steps}
                </BaseText>
                <View style={{ ...styles.bar, width: `${Math.min(steps / stepGoal * 100, 100)}%`, height: 4, backgroundColor: myos.accent }} />
              </View>
            ))}
          </View>
        )}

        {visibleRecords.length > 0 ? (
          visibleRecords.map((record: any) => (
            <View key={record.id} style={styles.recordRow}>
              <BaseText variant="bodyStrong" style={styles.recordLabel}>
                {record.bucket_date}
              </BaseText>
              <BaseText variant="body" style={styles.recordValue}>
                {record.steps} steps · {record.distance_m.toFixed(1)} km
              </BaseText>
            </View>
          ))
        ) : (
          <BaseText variant="caption">
            No activity data yet.
          </BaseText>
        )}
      </ScrollView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16, gap: 12, paddingBottom: 40 },
  summaryCard: {
    padding: 20,
    borderRadius: 20,
    backgroundColor: myos.surface,
    borderWidth: 1,
    borderColor: myos.border,
  },
  summaryTitle: { color: myos.textMuted },
  summaryValue: { color: myos.accent },
  chipRow: { flexDirection: "row", gap: 6, marginBottom: 12 },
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
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  gridCell: { width: "20%", aspectRatio: 1, alignItems: "center", justifyContent: "center", borderRadius: 10, backgroundColor: myos.surfaceAlt },
  recordRow: { padding: 12, borderRadius: 12, backgroundColor: myos.surface, marginTop: 8 },
  recordLabel: { color: myos.textMuted, fontSize: 12 },
  recordValue: { color: myos.text },
  bar: { height: 4, borderRadius: 2, backgroundColor: myos.accent },
});