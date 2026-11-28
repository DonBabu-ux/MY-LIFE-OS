import React from "react";
import {
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  View,
  RefreshControl,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useTheme } from "@design";
import {
  Screen,
  Header,
  Badge,
  Card,
  Icon,
  Text,
  GlassCard,
} from "../../../components";
import { Routes } from "../../../navigation/routes";
import { PermissionsModal } from "../../../permissions";
import { useSettingsStore } from "../../../state/settingsStore";
import { useDatabaseState } from "../../../state/databaseState";
import { useDashboard } from "../hooks/useDashboard";
import {
  MoneySummaryCard,
  PlannerCard,
  UsageCard,
  ActivityCard,
  ShoppingCard,
  VaultCard,
  DashboardSkeleton,
} from "../components";

const QUICK_ACTIONS = [
  {
    label: "Expense",
    icon: "arrow-down-circle-outline",
    tab: Routes.TabMoney,
    screen: Routes.AddTransaction,
  },
  {
    label: "Income",
    icon: "arrow-up-circle-outline",
    tab: Routes.TabMoney,
    screen: Routes.AddTransaction,
  },
  {
    label: "Task",
    icon: "checkbox-outline",
    tab: Routes.TabPlan,
    screen: Routes.DayView,
  },
  {
    label: "Note",
    icon: "document-outline",
    tab: Routes.TabVault,
    screen: Routes.NoteEditor,
  },
  {
    label: "Diary",
    icon: "book-outline",
    tab: Routes.TabVault,
    screen: Routes.DiaryEditor,
  },
  {
    label: "Shopping",
    icon: "cart-outline",
    tab: Routes.TabMoney,
    screen: Routes.ShoppingLists,
  },
  {
    label: "Reminder",
    icon: "alarm-outline",
    tab: Routes.TabPlan,
    screen: Routes.Upcoming,
  },
  {
    label: "Event",
    icon: "calendar-outline",
    tab: Routes.TabPlan,
    screen: Routes.DayView,
  },
] as const;

export const DashboardScreen: React.FC = () => {
  const theme = useTheme();
  const navigation = useNavigation<any>();
  const { data, refreshing, refresh } = useDashboard();
  const databaseStatus = useDatabaseState((s) => s.status);
  const hasPromptedPermissions = useSettingsStore((s) => s.hasPromptedPermissions);
  const [permissionsModalVisible, setPermissionsModalVisible] = React.useState(false);

  return (
    <Screen style={styles.container} padded={false}>
      <Header
        title={data?.greeting ?? "MyLifeOS"}
        subtitle={data?.formattedDate ?? "Preparing your day"}
        right={
          <View style={styles.headerRight}>
            <Badge label="Offline" variant="neutral" size="small" />
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => navigation.navigate(Routes.Search)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityLabel="Search local data"
            >
              <Icon name="search" size={20} color={theme.colors.text} />
            </TouchableOpacity>
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => navigation.navigate(Routes.Settings)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityLabel="Settings"
            >
              <Icon name="settings-outline" size={20} color={theme.colors.text} />
            </TouchableOpacity>
          </View>
        }
      />

      {/* Dynamic Island-inspired contextual pill */}
      <View style={{ paddingHorizontal: 16 }}>
        <GlassCard intensity="subtle" style={styles.island}>
          <Icon name="shield-checkmark-outline" size={16} color={theme.colors.success} />
          <Text variant="caption" color="textMuted">
            Your data stays on this device
          </Text>
          <Text variant="captionStrong" color="accent">
            M.Y.O.S.
          </Text>
        </GlassCard>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refresh}
            tintColor={theme.colors.accent}
            colors={[theme.colors.accent]}
          />
        }
      >
        {!hasPromptedPermissions && (
          <Card
            style={[
              styles.permissionBanner,
              {
                backgroundColor: `${theme.colors.accent}14`,
                borderColor: `${theme.colors.accent}40`,
              },
            ]}
          >
            <View style={styles.permissionBannerRow}>
              <View style={[styles.permIconBox, { backgroundColor: theme.colors.accent }]}>
                <Icon name="shield-checkmark" size={20} color="#FFF" />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text variant="bodyStrong" color="text">
                  Set up permissions
                </Text>
                <Text variant="caption" color="textMuted">
                  Enable only the features you want to use. Nothing is requested upfront.
                </Text>
              </View>
            </View>
            <TouchableOpacity
              style={[styles.permButton, { backgroundColor: theme.colors.accent }]}
              onPress={() => setPermissionsModalVisible(true)}
              activeOpacity={0.8}
            >
              <Text variant="captionStrong" style={{ color: "#FFF" }}>
                Review permissions
              </Text>
            </TouchableOpacity>
          </Card>
        )}

        <GlassCard intensity="regular" style={styles.quickPanel}>
          <Text variant="h3" color="text" style={styles.quickTitle}>
            Quick actions
          </Text>
          <View style={styles.quickGrid}>
            {QUICK_ACTIONS.map((action) => (
              <TouchableOpacity
                key={action.label}
                style={styles.quickItem}
                activeOpacity={0.75}
                onPress={() =>
                  navigation.navigate(action.tab, { screen: action.screen })
                }
              >
                <View style={[styles.quickIcon, { backgroundColor: `${theme.colors.accent}1A` }]}>
                  <Icon name={action.icon} size={19} color={theme.colors.accent} />
                </View>
                <Text variant="caption" color="textMuted">
                  {action.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </GlassCard>

        {data ? (
          <>
            <MoneySummaryCard
              data={data.money}
              onPress={() => navigation.navigate(Routes.TabMoney)}
            />
            <PlannerCard
              data={data.planner}
              onPress={() => navigation.navigate(Routes.TabPlan)}
            />
            <UsageCard
              data={data.phoneUsage}
              onPress={() => navigation.navigate(Routes.TabMore)}
            />
            <ActivityCard
              data={data.activity}
              onPress={() =>
                navigation.navigate(Routes.TabMore, {
                  screen: Routes.ActivityDashboard,
                })
              }
            />
            <ShoppingCard
              data={data.shopping}
              onPress={() => navigation.navigate(Routes.TabMoney)}
            />
            <VaultCard
              data={data.vault}
              onPress={() => navigation.navigate(Routes.TabVault)}
            />

            {data.vault.latestDiary && (
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() =>
                  navigation.navigate(Routes.TabVault, {
                    screen: Routes.DiaryTimeline,
                  })
                }
              >
                <Card style={styles.diaryShortcut} padding="md">
                  <View style={styles.diaryRow}>
                    <Icon
                      name="calendar-text-outline"
                      size={18}
                      color={theme.colors.accent}
                    />
                    <View style={{ flex: 1 }}>
                      <Text variant="bodyStrong" color="text">
                        Latest diary entry
                      </Text>
                      <Text variant="caption" color="textMuted">
                        {data.vault.latestDiary.title} ·{" "}
                        {data.vault.latestDiary.entryDate}
                      </Text>
                    </View>
                    <Icon
                      name="chevron-forward"
                      size={16}
                      color={theme.colors.textMuted}
                    />
                  </View>
                </Card>
              </TouchableOpacity>
            )}
          </>
        ) : (
          <DashboardSkeleton status={databaseStatus} />
        )}
      </ScrollView>

      <PermissionsModal
        visible={permissionsModalVisible}
        onClose={() => setPermissionsModalVisible(false)}
      />
    </Screen>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  headerRight: { flexDirection: "row", alignItems: "center", gap: 10 },
  island: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginBottom: 6,
  },
  scrollContent: {
    padding: 16,
    paddingTop: 8,
    paddingBottom: 112,
    gap: 12,
  },
  permissionBanner: {
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    gap: 10,
  },
  permissionBannerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  permIconBox: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  permButton: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
    borderRadius: 10,
  },
  quickPanel: { marginBottom: 4 },
  quickTitle: { marginBottom: 12 },
  quickGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 4,
  },
  quickItem: {
    width: "23%",
    alignItems: "center",
    gap: 6,
    paddingVertical: 4,
  },
  quickIcon: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  diaryShortcut: { marginBottom: 4 },
  diaryRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
});

export default DashboardScreen;
