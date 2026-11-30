import React from "react";
import { View, StyleSheet, ScrollView, Text, TouchableOpacity, Switch, ActivityIndicator } from "react-native";
import { myos } from "@design";
import { Screen, Header, Card, Text as BaseText, Icon, Badge } from "../../../components";
import {
  notificationEngine,
  NotificationCategory,
  FrequencyLimit,
  getTemplate,
  markTemplateUsed,
  recordNotification,
  getRecentNotifications,
  getNotificationPreferences,
  updateNotificationPreferences,
} from "../../../services/notificationEngine";
import { useUserStore } from "../../../state/userStore";

export const NotificationCenterScreen: React.FC = () => {
  const { userId } = useUserStore((s) => s.profile);
  const [categories, setCategories] = React.useState<string[]>([]);
  const [quietHoursStart, setQuietHoursStart] = React.useState<string>("");
  const [quietHoursEnd, setQuietHoursEnd] = React.useState<string>("");
  const [frequencyLimit, setFrequencyLimit] = React.useState<FrequencyLimit>(FrequencyLimit.NONE);
  const [notificationsEnabled, setNotificationsEnabled] = React.useState(true);
  const [recentlyUsed, setRecentlyUsed] = React.useState<Set<string>>(new Set());
  const [recentNotifications, setRecentNotifications] = React.useState([] as any[]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [showTemplatePreview, setShowTemplatePreview] = React.useState(false);
  const [selectedTemplate, setSelectedTemplate] = React.useState<{ key: string; text: string; category: NotificationCategory } | null>(null);

  const loadData = React.useCallback(async () => {
    setIsLoading(true);
    try {
      const prefs = await getNotificationPreferences(userId ?? "placeholder");
      const catArr = prefs?.categories ? prefs.categories.split(",") : [];
      setCategories(catArr);
      setQuietHoursStart(prefs?.quietHoursStart ?? "");
      setQuietHoursEnd(prefs?.quietHoursEnd ?? "");
      setFrequencyLimit(prefs?.frequencyLimit ?? FrequencyLimit.NONE);
      setNotificationsEnabled(prefs?.enabled !== false);

      const recent = await getRecentNotifications(userId ?? "placeholder", 20);
      setRecentNotifications(recent.map((n: any) => ({
        id: n.id,
        templateKey: n.template_key,
        category: n.category,
        sentAt: n.sentAt,
        delivered: n.delivered,
        read: n.read,
        dismissed: n.dismissed,
      })));

      const stored = typeof window !== "undefined" ? localStorage.getItem("notificationRecentlyUsed") : null;
      if (stored) {
        const parsed = JSON.parse(stored);
        setRecentlyUsed(new Set(parsed));
      }
    } catch (error) {
      console.error("Failed to load notification preferences:", error);
    } finally {
      setIsLoading(false);
    }
  }, [userId]);

  React.useEffect(() => {
    loadData();
  }, [loadData]);

  const toggleCategory = (category: string) => {
    setCategories(prev => {
      if (prev.includes(category)) return prev.filter(c => c !== category);
      return [...prev, category];
    });
  };

  const formatFrequency = (limit: FrequencyLimit): string => {
    const map: Record<FrequencyLimit, string> = {
      [FrequencyLimit.NONE]: "Disabled",
      [FrequencyLimit.ONCE_DAILY]: "Once daily",
      [FrequencyLimit.ONCE_WEEKLY]: "Once weekly",
      [FrequencyLimit.ONCE_MONTHLY]: "Once monthly",
    };
    return map[limit] || "Disabled";
  };

  const sendTestNotification = async () => {
    const template = getTemplate(NotificationCategory.WelcomeBack, recentlyUsed);
    if (template) {
      markTemplateUsed(template.key, recentlyUsed);
      await notificationEngine.scheduleNotification({
        id: Date.now(),
        title: "MyLifeOS Notification",
        body: template.text,
        category: template.category,
        actions: [{ id: "open", title: "Open", intent: "notification_center" }],
      });
      await recordNotification({
        userId,
        templateKey: template.key,
        category: template.category,
        sentAt: new Date().toISOString(),
      });
      setShowTemplatePreview(false);
    }
  };

  return (
    <React.Fragment>
      <Screen style={{ flex: 1, backgroundColor: myos.bg }} edges={["top", "bottom"]}>
        <Header title="Notification Center" subtitle="Settings and history" />
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <View style={styles.preferencesSection}>
            <BaseText style={styles.sectionTitle}>Notification Preferences</BaseText>

            <View style={styles.sectionRow}>
              <BaseText style={{ color: myos.textMuted }}>Categories</BaseText>
              <Switch
                checked={notificationsEnabled}
                onValueChange={setNotificationsEnabled}
                trackColor={{ false: myos.surfaceAlt, true: myos.accent }}
                thumbColor="#FFF"
              />
            </View>

            {categories.length > 0 ? (
              <View style={styles.categoryList}>
                {categories.map((cat) => (
                  <View key={cat} style={styles.categoryItem}>
                    <BaseText style={{ color: myos.text }}>{cat}</BaseText>
                    <Switch value={true} trackColor={{ false: myos.surfaceAlt, true: myos.accent }} thumbColor="#FFF" disabled />
                  </View>
                ))}
              </View>
            ) : (
              <BaseText style={{ color: myos.textMuted }}>No categories selected</BaseText>
            )}

            <View style={styles.sectionRow}>
              <BaseText style={{ color: myos.textMuted }}>Quiet hours</BaseText>
              <View style={styles.hoursInput}>
                <TextInput
                  placeholder="Start (HH:MM)"
                  value={quietHoursStart}
                  onChangeText={setQuietHoursStart}
                  keyboardType="numeric"
                  style={styles.input}
                />
                <BaseText style={{ color: myos.textMuted, margin: "0 4px" }}>–</BaseText>
                <TextInput
                  placeholder="End (HH:MM)"
                  value={quietHoursEnd}
                  onChangeText={setQuietHoursEnd}
                  keyboardType="numeric"
                  style={styles.input}
                />
              </View>
            </View>

            <View style={styles.sectionRow}>
              <BaseText style={{ color: myos.textMuted }}>Frequency limit</BaseText>
              <View style={styles.frequencySelector}>
                {Object.values(FrequencyLimit).map((limit) => (
                  <TouchableOpacity
                    key={limit}
                    style={[
                      styles.frequencyButton,
                      frequencyLimit === limit && styles.frequencyButtonActive,
                    ]}
                    onPress={() => setFrequencyLimit(limit as FrequencyLimit)}
                  >
                    <BaseText style={{
                      color: frequencyLimit === limit ? myos.accent : myos.textMuted,
                    }}>
                      {formatFrequency(limit)}
                    </BaseText>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </View>

          <View style={styles.historySection}>
            <BaseText style={{ color: myos.text, fontSize: 14, marginBottom: 12 }}>Notification History</BaseText>

            {isLoading ? (
              <ActivityIndicator size="small" />
            ) : null}

            {recentNotifications.length === 0 ? (
              <BaseText style={{ color: myos.textMuted }}>No notifications yet</BaseText>
            ) : (
              <View style={styles.notificationList}>
                {recentNotifications.map((notif) => (
                  <View key={notif.id} style={styles.notificationItem}>
                    <View style={styles.notificationMeta}>
                      <BaseText style={{ color: myos.textMuted }}>
                        {notif.sentAt ? new Date(notif.sentAt).toLocaleDateString() : "Unknown"}
                      </BaseText>
                      <BaseText style={{ color: myos.textMuted }}>
                        {notif.delivered ? "Delivered" : "Pending"}
                      </BaseText>
                    </View>
                    <View style={styles.notificationContent}>
                      <BaseText style={{ color: myos.text }}>{selectedTemplate?.text || "Notification"}</BaseText>
                      <BaseText style={{ color: myos.textMuted }}>{notif.category}</BaseText>
                    </View>
                    {notif.dismissed ? null : (
                      <TouchableOpacity style={{ padding: 4, marginLeft: 8, backgroundColor: myos.accentWash, borderRadius: 4 }} onPress={() => console.log("Mark as read")}>
                        <BaseText style={{ color: myos.accent }}>Mark as read</BaseText>
                      </TouchableOpacity>
                    )}
                  </View>
                ))}
              </View>
            )}
          </View>
        </ScrollView>
      </Screen>

      {showTemplatePreview && selectedTemplate && (
        <View style={styles.modalBackground} onPress={() => setShowTemplatePreview(false)}>
          <View style={styles.modalBox} style={{ maxWidth: "90%" }}>
            <BaseText style={{ color: myos.text, textAlign: "center", marginBottom: 16 }}>Template Preview</BaseText>
            <BaseText style={{ textAlign: "center", marginBottom: 12 }}>{selectedTemplate.text}</BaseText>
            <TouchableOpacity onPress={() => setShowTemplatePreview(false)}>
              <Icon name="close" size={20} color={myos.textMuted} />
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
  preferencesSection: {
    padding: 12,
    borderRadius: 16,
    backgroundColor: myos.surface,
    borderWidth: 1,
    borderColor: myos.border,
  },
  sectionTitle: { color: myos.text, fontSize: 14, marginBottom: 12 },
  sectionRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 },
  categoryList: { gap: 8, marginTop: 8 },
  categoryItem: {
    flexDirection: "row",
    alignItems: "center",
    padding: 8,
    backgroundColor: myos.surfaceAlt,
    borderRadius: 8,
  },
  input: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: myos.border,
    backgroundColor: myos.surfaceAlt,
    padding: 10,
    color: myos.text,
    width: 120,
  },
  separator: { color: myos.textMuted, marginHorizontal: 4 },
  frequencySelector: { gap: 8, marginTop: 4 },
  frequencyButton: {
    padding: 6,
    backgroundColor: myos.surfaceAlt,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: myos.border,
  },
  frequencyButtonActive: {
    padding: 6,
    backgroundColor: myos.accentWash,
    borderRadius: 6,
    borderColor: myos.accentBorder,
  },
  historySection: { marginTop: 16, paddingTop: 12, borderTopWidth: 1, borderTopColor: myos.divider },
  notificationList: { gap: 8 },
  notificationItem: {
    padding: 12,
    backgroundColor: myos.surface,
    borderRadius: 8,
    marginBottom: 8,
  },
  notificationMeta: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  notificationContent: { flex: 1, marginLeft: 8 },
  modalBackground: { flex: 1, backgroundColor: "rgba(0,0,0,0.4)" },
  modalBox: {
    width: "80%",
    backgroundColor: myos.surface,
    borderRadius: 16,
    padding: 20,
    alignSelf: "center",
  },
  closeButton: {
    padding: 8,
    alignSelf: "flex-end",
  },
});