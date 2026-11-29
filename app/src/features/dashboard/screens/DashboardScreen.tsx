import React from "react";
import {
  Animated,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text as RNText,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import { myos } from "@design";
import { Screen, Card, Icon, Text } from "../../../components";
import { Routes } from "../../../navigation/routes";
import { PermissionsModal } from "../../../permissions";
import { useSettingsStore } from "../../../state/settingsStore";
import { useDatabaseState } from "../../../state/databaseState";
import { useDashboard } from "../hooks/useDashboard";
import {
  AmbientHeader,
  PrivacyStrip,
  QuickActions,
  GradientSurface,
  MoneySummaryCard,
  PlannerCard,
  UsageCard,
  ActivityCard,
  ShoppingCard,
  VaultCard,
  DashboardSkeleton,
} from "../components";

const QUICK_ACTIONS = [
  { label: "Expense", icon: "arrow-down-circle-outline", tab: Routes.TabMoney, screen: Routes.AddTransaction },
  { label: "Income", icon: "arrow-up-circle-outline", tab: Routes.TabMoney, screen: Routes.AddTransaction },
  { label: "Task", icon: "checkbox-outline", tab: Routes.TabPlan, screen: Routes.DayView },
  { label: "Note", icon: "document-outline", tab: Routes.TabVault, screen: Routes.NoteEditor },
  { label: "Diary", icon: "book-open-outline", tab: Routes.TabVault, screen: Routes.DiaryEditor },
  { label: "Shopping", icon: "cart-outline", tab: Routes.TabMoney, screen: Routes.ShoppingLists },
  { label: "Reminder", icon: "alarm-outline", tab: Routes.TabPlan, screen: Routes.Upcoming },
  { label: "Event", icon: "calendar-days-outline", tab: Routes.TabPlan, screen: Routes.DayView },
] as const;

export const DashboardScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const { data, refreshing, refresh } = useDashboard();
  const databaseStatus = useDatabaseState((s) => s.status);
  const hasPromptedPermissions = useSettingsStore((s) => s.hasPromptedPermissions);
  const reducedMotion = useSettingsStore((s) => s.reducedMotion);
  const syncEnabled = useSettingsStore((s) =>
    Object.values(s.syncCategories).some(Boolean),
  );
  const [permissionsModalVisible, setPermissionsModalVisible] = React.useState(false);

  const fade = React.useRef(new Animated.Value(0)).current;
  React.useEffect(() => {
    if (reducedMotion) {
      fade.setValue(1);
      return;
    }
    Animated.timing(fade, {
      toValue: 1,
      duration: 220,
      useNativeDriver: true,
    }).start();
  }, [fade, reducedMotion]);

  return (
    <Screen style={[styles.container, { backgroundColor: myos.bg }]} padded={false}>
      <GradientSurface stops={myos.backgroundGradient} angle={90} />

      <AmbientHeader
        greeting={data?.greeting ?? "MyLifeOS"}
        date={data?.formattedDate ?? "Preparing your day"}
        syncEnabled={syncEnabled}
        onSearch={() => navigation.navigate(Routes.Search)}
        onSettings={() => navigation.navigate(Routes.Settings)}
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: insets.bottom + 118 },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refresh}
            tintColor={myos.pink}
            colors={[myos.pink]}
          />
        }
      >
        <Animated.View style={{ opacity: fade }}>
          <PrivacyStrip onPress={() => navigation.navigate(Routes.Settings)} />

          {!hasPromptedPermissions && (
            <Card
              style={[
                styles.permissionBanner,
                {
                  backgroundColor: myos.surface,
                  borderColor: myos.pinkBorder,
                },
              ]}
            >
              <View style={styles.permissionBannerRow}>
                <View style={styles.permIconBox}>
                  <Icon name="shield-checkmark" size={20} color={myos.pinkLight} />
                </View>
                <View style={styles.permissionCopy}>
                  <Text variant="bodyStrong" color="text" style={{ color: myos.text }}>
                    Set up permissions
                  </Text>
                  <Text variant="caption" color="textMuted" style={{ color: myos.textSecondary }}>
                    Enable only the features you want to use. Nothing is requested upfront.
                  </Text>
                </View>
              </View>
              <TouchableOpacity
                style={styles.permButton}
                onPress={() => setPermissionsModalVisible(true)}
                activeOpacity={0.8}
              >
                <RNText style={styles.permButtonText}>Review permissions</RNText>
              </TouchableOpacity>
            </Card>
          )}

          <QuickActions
            items={QUICK_ACTIONS.map((action) => ({
              label: action.label,
              icon: action.icon,
              onPress: () => navigation.navigate(action.tab, { screen: action.screen }),
            }))}
          />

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
                        name="calendar-days-outline"
                        size={18}
                        color={myos.pink}
                      />
                      <View style={styles.diaryCopy}>
                        <Text variant="bodyStrong" color="text" style={{ color: myos.text }}>
                          Latest diary entry
                        </Text>
                        <Text variant="caption" color="textMuted" style={{ color: myos.textSecondary }}>
                          {data.vault.latestDiary.title} · {data.vault.latestDiary.entryDate}
                        </Text>
                      </View>
                      <Icon name="chevron-forward" size={16} color={myos.pinkLight} />
                    </View>
                  </Card>
                </TouchableOpacity>
              )}
            </>
          ) : (
            <DashboardSkeleton status={databaseStatus} />
          )}
        </Animated.View>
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
  scroll: { zIndex: 1 },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 6,
    gap: 18,
  },
  permissionBanner: {
    padding: 14,
    borderRadius: 18,
    borderWidth: 1,
    gap: 10,
  },
  permissionBannerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  permIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: myos.pinkWash,
    borderWidth: 1,
    borderColor: myos.pinkBorder,
  },
  permissionCopy: { flex: 1, gap: 2 },
  permButton: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: myos.pink,
  },
  permButtonText: {
    color: "#FFFFFF",
    fontSize: myos.font.support,
    fontWeight: "700",
  },
  diaryShortcut: {
    marginBottom: 4,
    borderRadius: 18,
    borderColor: myos.border,
    backgroundColor: myos.surface,
  },
  diaryRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  diaryCopy: { flex: 1, gap: 2 },
});

export default DashboardScreen;
