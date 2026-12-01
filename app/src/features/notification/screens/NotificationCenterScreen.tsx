import React from "react";
import {
  View,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Switch,
  ActivityIndicator,
} from "react-native";
import { myos } from "@design";
import { Screen, Header, Text as BaseText } from "../../../components";
import {
  NotificationCategory,
  FrequencyLimit,
  getTemplate,
  markTemplateUsed,
  getRecentNotifications,
  getNotificationPreferences,
  updateNotificationPreferences,
} from "../../../services/notificationEngine";

/** Placeholder until a signed-in user directory is wired in. */
const DEFAULT_USER_ID = "default-user";

const ALL_CATEGORIES = Object.values(NotificationCategory);

type RecentNotification = {
  id: string;
  templateKey: string;
  category: string;
  sentAt: string;
};

const formatFrequency = (limit: FrequencyLimit): string => {
  const map: Record<FrequencyLimit, string> = {
    [FrequencyLimit.NONE]: "Disabled",
    [FrequencyLimit.ONCE_DAILY]: "Once daily",
    [FrequencyLimit.ONCE_WEEKLY]: "Once weekly",
    [FrequencyLimit.ONCE_MONTHLY]: "Once monthly",
  };
  return map[limit] ?? "Disabled";
};

const labelForCategory = (category: string): string =>
  category
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");

export const NotificationCenterScreen: React.FC = () => {
  const [categories, setCategories] = React.useState<string[]>([]);
  const [quietHoursStart, setQuietHoursStart] = React.useState<string>("");
  const [quietHoursEnd, setQuietHoursEnd] = React.useState<string>("");
  const [frequencyLimit, setFrequencyLimit] = React.useState<FrequencyLimit>(FrequencyLimit.NONE);
  const [notificationsEnabled, setNotificationsEnabled] = React.useState(true);
  const [recentNotifications, setRecentNotifications] = React.useState<RecentNotification[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [previewText, setPreviewText] = React.useState<string | null>(null);

  const loadData = React.useCallback(() => {
    setIsLoading(true);
    try {
      const prefs = getNotificationPreferences(DEFAULT_USER_ID);
      setCategories(prefs.categories ?? []);
      setQuietHoursStart(prefs.quietHoursStart ?? "");
      setQuietHoursEnd(prefs.quietHoursEnd ?? "");
      setFrequencyLimit(prefs.frequencyLimit ?? FrequencyLimit.NONE);
      setNotificationsEnabled(prefs.enabled !== false);

      const recent = getRecentNotifications(DEFAULT_USER_ID, 20) as RecentNotification[];
      setRecentNotifications(recent ?? []);
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadData();
  }, [loadData]);

  const persist = (next: {
    categories?: string[];
    quietHoursStart?: string;
    quietHoursEnd?: string;
    frequencyLimit?: FrequencyLimit;
    enabled?: boolean;
  }) => {
    updateNotificationPreferences({
      userId: DEFAULT_USER_ID,
      categories: next.categories ?? categories,
      quietHoursStart: next.quietHoursStart ?? quietHoursStart,
      quietHoursEnd: next.quietHoursEnd ?? quietHoursEnd,
      frequencyLimit: next.frequencyLimit ?? frequencyLimit,
      enabled: next.enabled ?? notificationsEnabled,
    });
  };

  const toggleCategory = (category: string) => {
    const next = categories.includes(category)
      ? categories.filter((c) => c !== category)
      : [...categories, category];
    setCategories(next);
    persist({ categories: next });
  };

  const previewTemplate = () => {
    const used = new Set<string>();
    const template = getTemplate(NotificationCategory.WelcomeBack, used);
    if (template) {
      markTemplateUsed(template.key, used);
      setPreviewText(template.text);
    }
  };

  return (
    <Screen style={styles.screen} edges={["top", "bottom"]}>
      <Header title="Notification Center" subtitle="Settings and history" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.preferencesSection}>
          <BaseText variant="bodyStrong" style={styles.sectionTitle}>
            Notification Preferences
          </BaseText>

          <View style={styles.sectionRow}>
            <BaseText style={styles.mutedText}>Notifications enabled</BaseText>
            <Switch
              value={notificationsEnabled}
              onValueChange={(value) => {
                setNotificationsEnabled(value);
                persist({ enabled: value });
              }}
              trackColor={{ false: myos.surfaceAlt, true: myos.accent }}
              thumbColor="#FFFFFF"
            />
          </View>

          <BaseText variant="caption" style={styles.groupLabel}>
            Categories
          </BaseText>
          <View style={styles.categoryList}>
            {ALL_CATEGORIES.map((cat) => {
              const active = categories.includes(cat);
              return (
                <TouchableOpacity
                  key={cat}
                  style={[styles.categoryItem, active ? styles.categoryItemActive : undefined]}
                  onPress={() => toggleCategory(cat)}
                >
                  <BaseText variant="caption" style={active ? styles.categoryTextActive : styles.mutedText}>
                    {labelForCategory(cat)}
                  </BaseText>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={styles.sectionRow}>
            <BaseText style={styles.mutedText}>Quiet hours</BaseText>
            <View style={styles.hoursRow}>
              <TextInput
                placeholder="Start"
                placeholderTextColor={myos.textMuted}
                value={quietHoursStart}
                onChangeText={(text) => {
                  setQuietHoursStart(text);
                  persist({ quietHoursStart: text });
                }}
                keyboardType="numeric"
                style={styles.input}
              />
              <BaseText style={styles.separator}>–</BaseText>
              <TextInput
                placeholder="End"
                placeholderTextColor={myos.textMuted}
                value={quietHoursEnd}
                onChangeText={(text) => {
                  setQuietHoursEnd(text);
                  persist({ quietHoursEnd: text });
                }}
                keyboardType="numeric"
                style={styles.input}
              />
            </View>
          </View>

          <BaseText variant="caption" style={styles.groupLabel}>
            Frequency limit
          </BaseText>
          <View style={styles.frequencySelector}>
            {Object.values(FrequencyLimit).map((limit) => (
              <TouchableOpacity
                key={limit}
                style={[
                  styles.frequencyButton,
                  frequencyLimit === limit ? styles.frequencyButtonActive : undefined,
                ]}
                onPress={() => {
                  setFrequencyLimit(limit);
                  persist({ frequencyLimit: limit });
                }}
              >
                <BaseText
                  variant="caption"
                  style={frequencyLimit === limit ? styles.categoryTextActive : styles.mutedText}
                >
                  {formatFrequency(limit)}
                </BaseText>
              </TouchableOpacity>
            ))}
          </View>

          <TouchableOpacity style={styles.previewButton} onPress={previewTemplate}>
            <BaseText variant="caption" style={styles.previewButtonText}>
              Preview a template
            </BaseText>
          </TouchableOpacity>
        </View>

        <View style={styles.historySection}>
          <BaseText variant="bodyStrong" style={styles.sectionTitle}>
            Notification History
          </BaseText>

          {isLoading ? <ActivityIndicator size="small" color={myos.accent} /> : null}

          {recentNotifications.length === 0 ? (
            <BaseText style={styles.mutedText}>No notifications yet</BaseText>
          ) : (
            <View style={styles.notificationList}>
              {recentNotifications.map((notif) => (
                <View key={notif.id} style={styles.notificationItem}>
                  <BaseText variant="caption" style={styles.mutedText}>
                    {notif.sentAt ? new Date(notif.sentAt).toLocaleDateString() : "Unknown"}
                  </BaseText>
                  <BaseText style={styles.notificationCategory}>
                    {labelForCategory(notif.category)}
                  </BaseText>
                </View>
              ))}
            </View>
          )}
        </View>

        {previewText ? (
          <View style={styles.previewCard}>
            <BaseText variant="bodyStrong" style={styles.previewTitle}>
              Template Preview
            </BaseText>
            <BaseText style={styles.previewText}>{previewText}</BaseText>
            <TouchableOpacity style={styles.closeButton} onPress={() => setPreviewText(null)}>
              <BaseText variant="caption" style={styles.categoryTextActive}>
                Close
              </BaseText>
            </TouchableOpacity>
          </View>
        ) : null}
      </ScrollView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: myos.bg },
  content: { padding: 16, gap: 12, paddingBottom: 40 },
  preferencesSection: {
    padding: 12,
    borderRadius: 16,
    backgroundColor: myos.surface,
    borderWidth: 1,
    borderColor: myos.border,
  },
  sectionTitle: { color: myos.text, fontSize: 14, marginBottom: 12 },
  mutedText: { color: myos.textMuted },
  groupLabel: { color: myos.textMuted, marginTop: 12, marginBottom: 6 },
  sectionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  categoryList: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  categoryItem: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: myos.surfaceAlt,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: myos.border,
  },
  categoryItemActive: { backgroundColor: myos.accentWash, borderColor: myos.accentBorder },
  categoryTextActive: { color: myos.accent },
  hoursRow: { flexDirection: "row", alignItems: "center" },
  input: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: myos.border,
    backgroundColor: myos.surfaceAlt,
    padding: 10,
    color: myos.text,
    width: 80,
  },
  separator: { color: myos.textMuted, marginHorizontal: 4 },
  frequencySelector: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 4 },
  frequencyButton: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: myos.surfaceAlt,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: myos.border,
  },
  frequencyButtonActive: { backgroundColor: myos.accentWash, borderColor: myos.accentBorder },
  previewButton: {
    marginTop: 16,
    paddingVertical: 8,
    alignItems: "center",
    borderRadius: 8,
    backgroundColor: myos.accentWash,
    borderWidth: 1,
    borderColor: myos.accentBorder,
  },
  previewButtonText: { color: myos.accent },
  historySection: { marginTop: 8, paddingTop: 12, borderTopWidth: 1, borderTopColor: myos.divider },
  notificationList: { gap: 8 },
  notificationItem: {
    padding: 12,
    backgroundColor: myos.surface,
    borderRadius: 8,
  },
  notificationCategory: { color: myos.text, marginTop: 4 },
  previewCard: {
    padding: 16,
    borderRadius: 16,
    backgroundColor: myos.surface,
    borderWidth: 1,
    borderColor: myos.border,
  },
  previewTitle: { color: myos.text, marginBottom: 8 },
  previewText: { color: myos.text, marginBottom: 12 },
  closeButton: { alignSelf: "flex-end", padding: 4 },
});
