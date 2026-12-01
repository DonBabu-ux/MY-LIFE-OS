import React from "react";
import { View, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator } from "react-native";
import { myos } from "@design";
import { Screen, Header, Text as BaseText } from "../../../components";
import {
  getUsageSummary,
  checkAllowance,
  defaultAllowances,
} from "../services/aiUsageService";

type Mode = "daily" | "weekly" | "monthly";

type UsageSummaryRow = {
  modelId: string;
  modelVersion: string;
  operation: string;
  totalInputTokens: number;
  totalOutputTokens: number;
  operationCount: number;
};

type ModelUsageRow = { modelKey: string; operationCount: number };

/** Placeholder until a signed-in user directory is wired in. */
const DEFAULT_USER_ID = "default-user";

const formatNumber = (value: number): string => {
  if (value >= 1000) {
    return `${(value / 1000).toFixed(1)}k`;
  }
  return `${value}`;
};

export const AiUsageDashboardScreen: React.FC = () => {
  const [mode, setMode] = React.useState<Mode>("daily");
  const [usageSummary, setUsageSummary] = React.useState<UsageSummaryRow[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [weeklyTrend, setWeeklyTrend] = React.useState<{ days: number[]; labels: string[] }>({
    days: [],
    labels: [],
  });
  const [modelUsage, setModelUsage] = React.useState<ModelUsageRow[]>([]);

  const loadUsage = React.useCallback(() => {
    setIsLoading(true);
    try {
      const today = new Date().toISOString().slice(0, 10);
      const daily = getUsageSummary(DEFAULT_USER_ID, today, today) as UsageSummaryRow[];
      setUsageSummary(daily);

      // Weekly trend (last 7 days).
      const now = new Date();
      const days: number[] = [];
      const labels: string[] = [];
      for (let i = 6; i >= 0; i--) {
        const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
        const key = day.toISOString().slice(0, 10);
        const summary = getUsageSummary(DEFAULT_USER_ID, key, key) as UsageSummaryRow[];
        const ops = summary.reduce((sum, r) => sum + (r.operationCount ?? 0), 0);
        days.push(ops);
        labels.push(key.slice(8, 10));
      }
      setWeeklyTrend({ days, labels });

      // Model usage (broad range).
      const modelResult = getUsageSummary(DEFAULT_USER_ID, "2000-01-01", "2100-12-31") as UsageSummaryRow[];
      const modelMap = new Map<string, number>();
      for (const r of modelResult) {
        const key = `${r.modelId}|${r.modelVersion || "unknown"}`;
        modelMap.set(key, (modelMap.get(key) ?? 0) + (r.operationCount ?? 0));
      }
      setModelUsage(
        Array.from(modelMap.entries()).map(([key, count]) => ({
          modelKey: key,
          operationCount: count,
        })),
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadUsage();
  }, [loadUsage]);

  const allowance = defaultAllowances;
  const dailyAllowance = checkAllowance(DEFAULT_USER_ID, "daily", allowance.daily);
  const weeklyAllowance = checkAllowance(DEFAULT_USER_ID, "weekly", allowance.weekly);
  const monthlyAllowance = checkAllowance(DEFAULT_USER_ID, "monthly", allowance.monthly);

  const allowancesForMode: Record<Mode, { remaining: number; total: number }> = {
    daily: { remaining: dailyAllowance.remaining, total: allowance.daily },
    weekly: { remaining: weeklyAllowance.remaining, total: allowance.weekly },
    monthly: { remaining: monthlyAllowance.remaining, total: allowance.monthly },
  };
  const activeAllowance = allowancesForMode[mode];

  const maxTrend = Math.max(1, ...weeklyTrend.days);

  return (
    <Screen style={styles.screen} edges={["top", "bottom"]}>
      <Header title="AI Usage" subtitle="Local usage tracking and allowances" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.summarySection}>
          <BaseText variant="bodyStrong" style={styles.summaryTitle}>
            Allowance &amp; Usage
          </BaseText>

          {isLoading ? <ActivityIndicator size="large" color={myos.accent} /> : null}

          <View style={styles.chipRow}>
            {(["daily", "weekly", "monthly"] as Mode[]).map((option) => (
              <TouchableOpacity
                key={option}
                style={[styles.chip, mode === option ? styles.chipActive : undefined]}
                onPress={() => setMode(option)}
              >
                <BaseText
                  variant="caption"
                  style={mode === option ? styles.chipTextActive : styles.chipText}
                >
                  {option.charAt(0).toUpperCase() + option.slice(1)}
                </BaseText>
              </TouchableOpacity>
            ))}
          </View>

          <View style={styles.allowanceRow}>
            <BaseText variant="caption" style={styles.mutedText}>
              Remaining
            </BaseText>
            <BaseText variant="h3" style={styles.allowanceValue}>
              {formatNumber(activeAllowance.remaining)} / {formatNumber(activeAllowance.total)}
            </BaseText>
          </View>

          <View style={styles.allowanceRow}>
            <BaseText variant="caption" style={styles.mutedText}>
              Operations today
            </BaseText>
            <BaseText variant="bodyStrong" style={styles.allowanceValue}>
              {usageSummary.reduce((sum, r) => sum + (r.operationCount ?? 0), 0)}
            </BaseText>
          </View>

          {weeklyTrend.labels.length > 0 ? (
            <View style={styles.grid}>
              {weeklyTrend.days.map((count, i) => (
                <View key={weeklyTrend.labels[i] ?? i} style={styles.gridCell}>
                  <BaseText variant="caption" style={styles.mutedText}>
                    {weeklyTrend.labels[i]}
                  </BaseText>
                  <View style={styles.barTrack}>
                    <View
                      style={[styles.bar, { height: `${Math.max(4, (count / maxTrend) * 100)}%` }]}
                    />
                  </View>
                </View>
              ))}
            </View>
          ) : null}

          {modelUsage.length > 0 ? (
            <View style={styles.modelSection}>
              <BaseText variant="bodyStrong" style={styles.summaryTitle}>
                Model Usage
              </BaseText>
              {modelUsage.map((m) => (
                <View key={m.modelKey} style={styles.modelRow}>
                  <BaseText variant="caption" style={styles.mutedText}>
                    {m.modelKey}
                  </BaseText>
                  <BaseText variant="body" style={styles.modelCount}>
                    {m.operationCount} operations
                  </BaseText>
                </View>
              ))}
            </View>
          ) : null}
        </View>
      </ScrollView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: myos.bg },
  content: { padding: 16, gap: 12, paddingBottom: 40 },
  summarySection: {
    padding: 12,
    borderRadius: 16,
    backgroundColor: myos.surface,
    borderWidth: 1,
    borderColor: myos.border,
  },
  summaryTitle: { color: myos.text, fontSize: 14, marginBottom: 8 },
  mutedText: { color: myos.textMuted },
  allowanceRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 8,
  },
  allowanceValue: { color: myos.accent },
  chipRow: { flexDirection: "row", gap: 6, marginVertical: 10 },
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
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 12 },
  gridCell: {
    width: "12%",
    aspectRatio: 0.5,
    alignItems: "center",
    justifyContent: "flex-end",
    borderRadius: 8,
    backgroundColor: myos.surfaceAlt,
    paddingVertical: 4,
  },
  barTrack: {
    width: "60%",
    height: "70%",
    justifyContent: "flex-end",
    marginTop: 4,
  },
  bar: { width: "100%", backgroundColor: myos.accent, borderRadius: 4 },
  modelSection: {
    marginTop: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: myos.divider,
  },
  modelRow: {
    padding: 8,
    borderRadius: 10,
    backgroundColor: myos.surfaceAlt,
    marginTop: 4,
  },
  modelCount: { color: myos.accent, marginTop: 2 },
});
