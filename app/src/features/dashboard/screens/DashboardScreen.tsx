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
  MpesaHeroCard,
  FinancialSummary,
  RecentTransactions,
  DailyOverview,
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
        onNotifications={() => navigation.navigate(Routes.Settings)}
        onSettings={() => navigation.navigate(Routes.Settings)}
        onProfile={() => navigation.navigate(Routes.Settings)}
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
            tintColor={myos.accent}
            colors={[myos.accent]}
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
                  borderColor: myos.accentBorder,
                },
              ]}
            >
              <View style={styles.permissionBannerRow}>
                <View style={styles.permIconBox}>
                  <Icon name="shield-checkmark" size={20} color={myos.accent} />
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
              <MpesaHeroCard
                mpesa={data.mpesa}
                money={data.money}
                onOpenMoney={() => navigation.navigate(Routes.TabMoney)}
              />
              <FinancialSummary money={data.money} />
              <RecentTransactions
                transactions={data.money.recentTransactions}
                currency={data.money.currency}
                onTransaction={(id) =>
                  navigation.navigate(Routes.TabMoney, {
                    screen: Routes.TransactionDetail,
                    params: { id },
                  })
                }
                onViewAll={() =>
                  navigation.navigate(Routes.TabMoney, { screen: Routes.TransactionsList })
                }
              />
              <DailyOverview
                data={data}
                onTasks={() => navigation.navigate(Routes.TabPlan, { screen: Routes.DayView })}
                onSchedule={() => navigation.navigate(Routes.TabPlan, { screen: Routes.Upcoming })}
                onUsage={() =>
                  navigation.navigate(Routes.TabMore, { screen: Routes.UsageDashboard })
                }
                onActivity={() =>
                  navigation.navigate(Routes.TabMore, { screen: Routes.ActivityDashboard })
                }
              />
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
    backgroundColor: myos.accentWash,
    borderWidth: 1,
    borderColor: myos.accentBorder,
  },
  permissionCopy: { flex: 1, gap: 2 },
  permButton: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: myos.accent,
  },
  permButtonText: {
    color: "#FFFFFF",
    fontSize: myos.font.support,
    fontWeight: "700",
  },
});

export default DashboardScreen;
