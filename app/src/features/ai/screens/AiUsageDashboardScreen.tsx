import React from "react";
import { View, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Switch } from "react-native";
import { myos } from "@design";
import { Screen, Header, Card, Text as BaseText, Icon, Badge } from "../../../components";
import { aiUsageService } from "../../../services/aiUsageService";
import { useUserStore } from "../../../state/userStore";

export const AiUsageDashboardScreen: React.FC = () => {
  const { userId } = useUserStore((s) => s.profile);
  const [mode, setMode] = React.useState<"daily" | "weekly" | "monthly">("daily");
  const [usageSummary, setUsageSummary] = React.useState([] as any[]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [weeklyTrend, setWeeklyTrend] = React.useState({ days: [] as number[], labels: [] as string[] });
  const [modelUsage, setModelUsage] = React.useState([] as { modelKey: string; operationCount: number }[]);
  const [allowance, setAllowance] = React.useState({ daily: 1000, weekly: 5000, monthly: 20000, annual: 250000 });
  const [usage, setUsage] = React.useState({ daily: 0, weekly: 0, monthly: 0 });
  const [showResetModal, setShowResetModal] = React.useState(false);
  const [confirmReset, setConfirmReset] = React.useState(false);

  const formatMinutes = (minutes: number): string => {
    if (minutes >= 1440) {
      const days = Math.floor(minutes / 1440);
      const remainingMins = minutes % 1440;
      return `${days} day${days !== 1 ? 's' : ''} ${remainingMins} min`;
    }
    return `${minutes} min`;
  };

  const loadUsage = React.useCallback(async () => {
    setIsLoading(true);
    try {
      if (userId) {
        // Daily usage for today
        const today = new Date().toISOString().slice(0, 10);
        const daily = await aiUsageService.getUsageSummary(userId, today, today);
        setUsageSummary(daily);

        // Update usage counts
        const dailyInput = daily.reduce((sum: number, r: any) => sum + (r.totalInputTokens ?? 0), 0);
        const dailyOutput = daily.reduce((sum: number, r: any) => sum + (r.totalOutputTokens ?? 0), 0);
        setUsage(prev => ({
          daily: prev.daily + dailyInput + dailyOutput,
          weekly: prev.weekly + dailyInput + dailyOutput,
          monthly: prev.monthly + dailyInput + dailyOutput,
        }));

        // Weekly trend
        const now = new Date();
        const startOfWeekKey = (now.getDay() + 6) % 7;
        const startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - startOfWeekKey);
        const startStr = startDate.toISOString().slice(0, 10);
        const weeklyResult: any[] = [];
        const labels: string[] = [];
        for (let i = 0; i < 7; i++) {
          const day = new Date(startDate);
          day.setDate(startDate.getDate() + i);
          const dayKeyVal = day.toISOString().slice(0, 10);
          const daySummary = await aiUsageService.getUsageSummary(userId, dayKeyVal, dayKeyVal);
          weeklyResult.push(...daySummary);
          labels.push(dayKeyVal.slice(8, 10));
        }
        setWeeklyTrend({
          days: weeklyResult.map((r: any) => r.operationCount ?? 0),
          labels,
        });

        // Model usage
        const modelResult: any[] = await aiUsageService.getUsageSummary(userId, "2000-01-01", "2025-12-31");
        const modelMap = new Map<string, number>();
        for (const r of modelResult) {
          const key = `${r.modelId}|${r.modelVersion || 'unknown'}`;
          modelMap.set(key, (modelMap.get(key) ?? 0) + (r.operationCount ?? 0));
        }
        setModelUsage(Array.from(modelMap.entries()).map(([key, count]) => ({
          modelKey: key,
          operationCount: count,
        })));
      }
    } catch (error) {
      console.error("Failed to load AI usage:", error);
    } finally {
      setIsLoading(false);
    }
  }, [userId]);

  // Initial load
  React.useEffect(() => {
    loadUsage();
  }, [loadUsage]);

  const checkDailyAllowance = aiUsageService.checkAllowance(userId ?? "placeholder", "daily", allowance.daily);
  const checkWeeklyAllowance = aiUsageService.checkAllowance(userId ?? "placeholder", "weekly", allowance.weekly);
  const checkMonthlyAllowance = aiUsageService.checkAllowance(userId ?? "placeholder", "monthly", allowance.monthly);

  return (
    <React.Fragment>
      <Screen style={{ flex: 1, backgroundColor: myos.bg }} edges={["top", "bottom"]}>
        <Header title="AI Usage" subtitle="Local usage tracking and allowances" />
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <View style={styles.summarySection}>
            <BaseText variant="bodyStrong" style={styles.summaryTitle}>
              Allowance & Usage</BaseText>

            {isLoading ? (
              <ActivityIndicator size="large" />
            ) : null}

            <View style={styles.allowanceRow}>
              <BaseText variant="caption" style={{ color: myos.textMuted }}>Daily</BaseText>
              <BaseText variant="h3" style={styles.allowanceValue}>
                {checkDailyAllowance.remaining} / {formatMinutes(allowance.daily)} remaining</BaseText>
            </View>

            <View style={styles.allowanceRow}>
              <BaseText variant="caption" style={{ color: myos.textMuted }}>Weekly</BaseText>
              <BaseText variant="h3" style={styles.allowanceValue}>
                {checkWeeklyAllowance.remaining} / {formatMinutes(allowance.weekly)} remaining</BaseText>
            </View>

            <View style={styles.allowanceRow}>
              <BaseText variant="caption" style={{ color: myos.textMuted }}>Monthly</BaseText>
              <BaseText variant="h3" style={styles.allowanceValue}>
                {checkMonthlyAllowance.remaining} / {formatMinutes(allowance.monthly)} remaining</BaseText>
            </View>

            {usageSummary.length > 0 && (
              <View style={styles.resetInfo}>
                <BaseText variant="caption" style={{ color: myos.textMuted }}>
                  Reset period: {mode === "daily" ? "daily" : mode === "weekly" ? "weekly" : "monthly"}
                </BaseText>
                <TouchableOpacity style={styles.resetButton} onPress={() => setShowResetModal(true)}>
                  <BaseText variant="caption" style={{ color: myos.warning }}>Reset usage</BaseText>
                </TouchableOpacity>
              </View>
            )}

            <View style={styles.chipRow}>
              {["daily", "weekly", "monthly"].map((option) => (
                <TouchableOpacity
                  key={option}
                  style={[styles.chip, mode === option && styles.chipActive]}
                  onPress={() => setMode(option as Mode)}
                >
                  <BaseText variant="caption" style={mode === option ? styles.chipTextActive : styles.chipText}>
                    {option}</BaseText>
                  </TouchableOpacity>
              ))}
            </View>

            {weeklyTrend.labels.length > 0 && (
              <View style={styles.grid}>
                {weeklyTrend.days.map((days: number, i: number) => (
                  <View key={i} style={styles.gridCell}>
                    <BaseText variant="caption" style={{ color: myos.text }}>{days}</BaseText>
                    <View style={styles.bar} style={{ width: `${Math.min(days / 100 * 100, 100)}%` }} />
                  </View>
                ))}
              </View>
            )}

            {modelUsage.length > 0 && (
              <View style={styles.modelSection}>
                <BaseText variant="bodyStrong" style={styles.summaryTitle}>
                  Model Usage
                </BaseText>
                {modelUsage.map((m, i) => (
                  <View key={i} style={styles.modelRow}>
                    <BaseText variant="caption" style={{ color: myos.textMuted }}>{m.modelKey}</BaseText>
                    <BaseText variant="body" style={styles.modelCount}>{m.operationCount} operations</BaseText>
                  </View>
                ))}
              </View>
            )}
          </View>
        </ScrollView>
      </Screen>

      {/* Reset Confirmation Modal */}
      {showResetModal && (
        <View style={styles.modalBackground} onPress={() => setShowResetModal(false)} onPressOutside={() => setShowResetModal(false)}>
          <View style={styles.modalBox} role="dialog" aria-label="Reset AI Usage">
            <BaseText variant="bodyStrong" style={styles.modalTitle}>Reset AI Usage</BaseText>
            <BaseText variant="caption" style={{ color: myos.textMuted }}>\n              This will reset all AI usage counters. Are you sure?\n            </BaseText>
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelButton} onPress={() => { setShowResetModal(false); setConfirmReset(false); }}>
                <BaseText variant="body" style={styles.cancelText}>Cancel</BaseText>
              </TouchableOpacity>
              <TouchableOpacity style={styles.confirmButton} onPress={() => { setConfirmReset(true); setShowResetModal(false); }}>
                <BaseText variant="body" style={styles.confirmText}>Reset</BaseText>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}

      {/* Reset Confirmation Action */}
      {confirmReset && (
        <View style={styles.confirmBackground} onPress={() => setConfirmReset(false)}>
          <View style={styles.confirmBox} role="alert" aria-labelledby="reset-success">
            <BaseText variant="bodyStrong" style={styles.modalTitle}>Usage Reset</BaseText>
            <BaseText variant="caption" style={{ color: myos.success }}>AI usage counters have been reset.</BaseText>
            <TouchableOpacity style={styles.closeButton} onPress={() => setConfirmReset(false)}>
              <Icon name="checkmark" size={20} color={myos.success} />
            </TouchableOpacity>
          </View>
        </View>
      )}
    </React.Fragment>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16, gap: 12, paddingBottom: 40 },
  summarySection: {
    padding: 12,
    borderRadius: 16,
    backgroundColor: myos.surface,
    borderWidth: 1,
    borderColor: myos.border,
  },
  summaryTitle: { color: myos.text, fontSize: 14 },
  allowanceRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 8 },
  allowanceValue: { color: myos.accent, fontSize: 24 },
  resetInfo: { marginTop: 4, color: myos.textMuted },
  chipRow: {
    flexDirection: "row",
    gap: 6,
    marginBottom: 12,
  },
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
  gridCell: {
    width: "20%",
    aspectRatio: 1,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
    backgroundColor: myos.surfaceAlt,
  },
  modelSection: { marginTop: 16, paddingTop: 12, borderTopWidth: 1, borderTopColor: myos.divider },
  modelRow: { padding: 8, borderRadius: 10, backgroundColor: myos.surface, marginTop: 4 },
  modelCount: { color: myos.accent },
  modalBackground: { flex: 1, backgroundColor: "rgba(0,0,0,0.4)" },
  modalBox: {
    width: "80%",
    backgroundColor: myos.surface,
    borderRadius: 16,
    padding: 20,
    alignSelf: "center",
  },
  modalTitle: { color: myos.text, textAlign: "center", marginBottom: 16 },
  modalActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    marginTop: 12,
  },
  cancelButton: { padding: 8, marginRight: 8, backgroundColor: myos.surfaceAlt },
  cancelText: { color: myos.textMuted },
  confirmButton: { padding: 8, marginLeft: 8, backgroundColor: myos.accent },
  confirmText: { color: "#FFFFFF" },
  confirmBackground: { flex: 1, backgroundColor: "rgba(0,0,0,0.4)" },
  confirmBox: {
    width: "80%",
    backgroundColor: myos.surface,
    borderRadius: 16,
    padding: 20,
    alignSelf: "center",
    marginTop: 80,
  },
  closeButton: { padding: 8, alignSelf: "flex-end" },
});