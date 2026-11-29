import React from "react";
import { ScrollView, StyleSheet, TouchableOpacity, View } from "react-native";
import { myos } from "@design";
import { Screen, Header, Icon, Text } from "../../../components";
import { useSettingsStore, type SpamReport } from "../../../state/settingsStore";

const CATEGORY_LABEL: Record<SpamReport["category"], string> = {
  scam: "Scam call",
  fraud: "Fraud attempt",
  telemarketing: "Telemarketing",
  suspicious: "Suspicious",
};

export const SpamReportsScreen: React.FC = () => {
  const reports = useSettingsStore((s) => s.spamReports);
  const blockedNumbers = useSettingsStore((s) => s.blockedNumbers);
  const removeSpamReport = useSettingsStore((s) => s.removeSpamReport);
  const toggleBlocked = useSettingsStore((s) => s.toggleBlockedNumber);

  const confidence = (number: string): string => {
    const count = reports.filter((report) => report.number === number).length;
    if (count >= 5) return "Multiple reports";
    if (count >= 2) return "A few reports";
    if (count === 1) return "Single report · unconfirmed";
    return "No reports";
  };

  return (
    <Screen style={[styles.screen, { backgroundColor: myos.bg }]} edges={["top", "bottom"]}>
      <Header title="Spam & blocking" subtitle="Local, community-reported only" />

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.card}>
          <Text variant="bodyStrong" style={styles.sectionTitle}>
            Reports
          </Text>
          {reports.length === 0 ? (
            <Text variant="caption" color="textMuted">
              No spam reports stored on this device.
            </Text>
          ) : (
            reports.map((report) => (
              <View key={report.id} style={styles.reportRow}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text variant="bodyStrong" style={styles.number}>
                    {report.number}
                  </Text>
                  <Text variant="caption" color="textMuted">
                    {CATEGORY_LABEL[report.category]} · {new Date(report.createdAt).toLocaleDateString()}
                  </Text>
                  <Text variant="caption" style={{ color: myos.warning }}>
                    {confidence(report.number)}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => toggleBlocked(report.number)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Icon
                    name={blockedNumbers.includes(report.number) ? "lock-open-outline" : "lock-closed-outline"}
                    size={19}
                    color={myos.accent}
                  />
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => removeSpamReport(report.id)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Icon name="trash-outline" size={18} color={myos.danger} />
                </TouchableOpacity>
              </View>
            ))
          )}
        </View>

        <View style={styles.card}>
          <Text variant="bodyStrong" style={styles.sectionTitle}>
            Blocked numbers
          </Text>
          {blockedNumbers.length === 0 ? (
            <Text variant="caption" color="textMuted">
              No numbers blocked.
            </Text>
          ) : (
            blockedNumbers.map((number) => (
              <View key={number} style={styles.blockedRow}>
                <Text variant="body" style={styles.number}>
                  {number}
                </Text>
                <TouchableOpacity onPress={() => toggleBlocked(number)}>
                  <Text variant="caption" style={styles.link}>
                    Unblock
                  </Text>
                </TouchableOpacity>
              </View>
            ))
          )}
        </View>

        <Text variant="caption" color="textMuted" style={styles.disclaimer}>
          A single report never labels a number as fraud. Reports are stored locally and are not
          shared with any service.
        </Text>
      </ScrollView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16, gap: 14, paddingBottom: 40 },
  card: {
    padding: 16,
    borderRadius: 20,
    gap: 12,
    backgroundColor: myos.surface,
    borderWidth: 1,
    borderColor: myos.border,
  },
  sectionTitle: { color: myos.text },
  reportRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: myos.divider,
  },
  blockedRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 8,
  },
  number: { color: myos.text },
  link: { color: myos.accent },
  disclaimer: { lineHeight: 18, textAlign: "center" },
});
