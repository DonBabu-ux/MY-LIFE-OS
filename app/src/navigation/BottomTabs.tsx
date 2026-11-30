import React from "react";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { View, Text, Pressable, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { myos } from "@design";
import { GlassCard } from "../components/primitives/GlassCard";
import type { BottomTabParamList } from "./types";
import { Routes } from "./routes";
import { Icon } from "../components/primitives/Icon";

import { createNativeStackNavigator } from "@react-navigation/native-stack";
import type {
  DashboardStackParamList,
  MoneyStackParamList,
  VaultStackParamList,
  PlanStackParamList,
  MoreStackParamList,
} from "./types";
import { DashboardScreen } from "../features/dashboard";
import { BudgetsScreen } from "../features/budgets";
import { SavingsScreen } from "../features/savings";
import { InvestmentsScreen } from "../features/investments";
import { RecurringIncomeScreen } from "../features/recurring-income";
import {
  FinanceDashboardScreen,
  TransactionsListScreen,
  TransactionDetailScreen,
  AddTransactionScreen,
} from "../features/finance";
import {
  ReceiptsListScreen,
  ReceiptDetailScreen,
  ReceiptImportScreen,
} from "../features/receipts";
import {
  ListsScreen as ShoppingListsScreen,
  ListDetailScreen as ShoppingListDetailScreen,
  PriceHistoryScreen,
} from "../features/shopping";
import {
  NotesListScreen,
  NoteEditorScreen,
  TagsManagerScreen,
} from "../features/notes";
import {
  DiaryTimelineScreen,
  DiaryCalendarScreen,
  DiaryEditorScreen,
} from "../features/diary";
import {
  DayViewScreen,
  TaskDetailScreen,
  UpcomingViewScreen,
} from "../features/planner";
import {
  UsageDashboardScreen,
  AppDetailScreen,
  FocusRulesScreen,
} from "../features/usage";
import {
  ActivityDashboardScreen,
  ActivityHistoryScreen,
} from "../features/activity";
import {
  ContactsListScreen,
  ContactDetailScreen,
  DuplicateReviewScreen,
} from "../features/contacts";
import {
  MyAIStudioScreen,
  RecorderScreen,
  ScannerScreen,
  AssistantScreen,
  PdfStudioScreen,
  StudyCentreScreen,
  LibraryScreen,
  ModelManagerScreen,
} from "../features/myai";
import {
  OfficeHomeScreen,
  MyPdfStudioScreen,
  MyFilesScreen,
  OfficeDocumentScreen,
  OfficeEditorScreen,
  MyOfficeWriterScreen,
  MySheetsScreen,
  MySlidesScreen,
  SlidesEditorScreen,
  SlidesPresenterScreen,
  MyImageScreen,
  MyAiOfficeScreen,
  DocumentChatScreen,
} from "../features/office";
import { MoreHubScreen } from "../screens/MoreHubScreen";
import { ProfileScreen } from "../screens/ProfileScreen";
import { VaultHubScreen } from "../screens/VaultHubScreen";
import { PlanHubScreen } from "../screens/PlanHubScreen";
import { EventsScreen } from "../features/events";
import { RemindersScreen } from "../features/reminders";
import {
  CallerIdScreen,
  RecentCallsScreen,
  CallerProfileScreen,
  SpamReportsScreen,
} from "../features/caller";

// Tab definitions. Active Home uses the restrained indigo signature.
const TABS = [
  { icon: "home", label: "Home", color: myos.accent },
  { icon: "cash", label: "Money", color: myos.accentSecondary },
  { icon: "lock-closed", label: "Vault", color: myos.accentSecondary },
  { icon: "calendar", label: "Plan", color: myos.accentSecondary },
  { icon: "grid", label: "More", color: myos.accentSecondary },
] as const;

// ─── Stacks ────────────────────────────────────────────────────────────────────
const DashboardNav = createNativeStackNavigator<DashboardStackParamList>();
const DashboardStack = () => (
  <DashboardNav.Navigator screenOptions={{ headerShown: false, animation: "slide_from_right" }}>
    <DashboardNav.Screen name={Routes.DashboardHome} component={DashboardScreen} />
  </DashboardNav.Navigator>
);

const MoneyNav = createNativeStackNavigator<MoneyStackParamList>();
const MoneyStack = () => (
  <MoneyNav.Navigator screenOptions={{ headerShown: false, animation: "slide_from_right" }}>
    <MoneyNav.Screen name={Routes.FinanceHome} component={FinanceDashboardScreen} />
    <MoneyNav.Screen name={Routes.Budgets} component={BudgetsScreen} />
    <MoneyNav.Screen name={Routes.Savings} component={SavingsScreen} />
    <MoneyNav.Screen name={Routes.Investments} component={InvestmentsScreen} />
    <MoneyNav.Screen name={Routes.RecurringIncome} component={RecurringIncomeScreen} />
    <MoneyNav.Screen name={Routes.TransactionsList} component={TransactionsListScreen} />
    <MoneyNav.Screen name={Routes.TransactionDetail} component={TransactionDetailScreen} />
    <MoneyNav.Screen name={Routes.AddTransaction} component={AddTransactionScreen} options={{ animation: "slide_from_bottom" }} />
    <MoneyNav.Screen name={Routes.ReceiptsList} component={ReceiptsListScreen} />
    <MoneyNav.Screen name={Routes.ReceiptDetail} component={ReceiptDetailScreen} />
    <MoneyNav.Screen name={Routes.ReceiptImport} component={ReceiptImportScreen} options={{ animation: "slide_from_bottom" }} />
    <MoneyNav.Screen name={Routes.ShoppingLists} component={ShoppingListsScreen} />
    <MoneyNav.Screen name={Routes.ShoppingListDetail} component={ShoppingListDetailScreen} />
    <MoneyNav.Screen name={Routes.PriceHistory} component={PriceHistoryScreen} />
  </MoneyNav.Navigator>
);

const VaultNav = createNativeStackNavigator<VaultStackParamList>();
const VaultStack = () => (
  <VaultNav.Navigator screenOptions={{ headerShown: false, animation: "slide_from_right" }}>
    <VaultNav.Screen name={Routes.VaultHome} component={VaultHubScreen} />
    <VaultNav.Screen name={Routes.NotesList} component={NotesListScreen} />
    <VaultNav.Screen name={Routes.NoteEditor} component={NoteEditorScreen} options={{ animation: "slide_from_right" }} />
    <VaultNav.Screen name={Routes.TagsManager} component={TagsManagerScreen} />
    <VaultNav.Screen name={Routes.DiaryTimeline} component={DiaryTimelineScreen} />
    <VaultNav.Screen name={Routes.DiaryCalendar} component={DiaryCalendarScreen} />
    <VaultNav.Screen name={Routes.DiaryEditor} component={DiaryEditorScreen} options={{ animation: "slide_from_right" }} />
  </VaultNav.Navigator>
);

const PlanNav = createNativeStackNavigator<PlanStackParamList>();
const PlanStack = () => (
  <PlanNav.Navigator screenOptions={{ headerShown: false, animation: "slide_from_right" }}>
    <PlanNav.Screen name={Routes.PlanHome} component={PlanHubScreen} />
    <PlanNav.Screen name={Routes.Events} component={EventsScreen} />
    <PlanNav.Screen name={Routes.Reminders} component={RemindersScreen} />
    <PlanNav.Screen name={Routes.DayView} component={DayViewScreen} />
    <PlanNav.Screen name={Routes.TaskDetail} component={TaskDetailScreen} options={{ animation: "slide_from_bottom" }} />
    <PlanNav.Screen name={Routes.Upcoming} component={UpcomingViewScreen} />
  </PlanNav.Navigator>
);

const MoreNav = createNativeStackNavigator<MoreStackParamList>();
const MoreStack = () => (
  <MoreNav.Navigator screenOptions={{ headerShown: false, animation: "slide_from_right" }}>
    <MoreNav.Screen name={Routes.MoreHub} component={MoreHubScreen} />
    <MoreNav.Screen name={Routes.Profile} component={ProfileScreen} />
    <MoreNav.Screen name={Routes.UsageDashboard} component={UsageDashboardScreen} />
    <MoreNav.Screen name={Routes.AppDetail} component={AppDetailScreen} />
    <MoreNav.Screen name={Routes.FocusRules} component={FocusRulesScreen} />
    <MoreNav.Screen name={Routes.ActivityDashboard} component={ActivityDashboardScreen} />
    <MoreNav.Screen name={Routes.ActivityHistory} component={ActivityHistoryScreen} />
    <MoreNav.Screen name={Routes.ContactsList} component={ContactsListScreen} />
    <MoreNav.Screen name={Routes.ContactDetail} component={ContactDetailScreen} />
    <MoreNav.Screen name={Routes.DuplicateReview} component={DuplicateReviewScreen} />
    <MoreNav.Screen name={Routes.CallerId} component={CallerIdScreen} />
    <MoreNav.Screen name={Routes.RecentCalls} component={RecentCallsScreen} />
    <MoreNav.Screen name={Routes.CallerProfile} component={CallerProfileScreen} />
    <MoreNav.Screen name={Routes.SpamReports} component={SpamReportsScreen} />
    <MoreNav.Screen name={Routes.AiStudio} component={MyAIStudioScreen} />
    <MoreNav.Screen name={Routes.AiRecorder} component={RecorderScreen} />
    <MoreNav.Screen name={Routes.AiScanner} component={ScannerScreen} />
    <MoreNav.Screen name={Routes.AiAssistant} component={AssistantScreen} />
    <MoreNav.Screen name={Routes.AiPdfStudio} component={PdfStudioScreen} />
    <MoreNav.Screen name={Routes.AiStudyCentre} component={StudyCentreScreen} />
    <MoreNav.Screen name={Routes.AiLibrary} component={LibraryScreen} />
    <MoreNav.Screen name={Routes.AiModelManager} component={ModelManagerScreen} options={{ animation: "slide_from_bottom" }} />
    <MoreNav.Screen name={Routes.OfficeHome} component={OfficeHomeScreen} />
    <MoreNav.Screen name={Routes.MyPdfStudio} component={MyPdfStudioScreen} />
    <MoreNav.Screen name={Routes.MyFiles} component={MyFilesScreen} />
    <MoreNav.Screen name={Routes.OfficeDocument} component={OfficeDocumentScreen} />
    <MoreNav.Screen name={Routes.OfficeEditor} component={OfficeEditorScreen} />
    <MoreNav.Screen name={Routes.MyOfficeWriter} component={MyOfficeWriterScreen} />
    <MoreNav.Screen name={Routes.MySheets} component={MySheetsScreen} />
    <MoreNav.Screen name={Routes.MySlides} component={MySlidesScreen} />
    <MoreNav.Screen name={Routes.SlidesEditor} component={SlidesEditorScreen} />
    <MoreNav.Screen name={Routes.SlidesPresenter} component={SlidesPresenterScreen} />
    <MoreNav.Screen name={Routes.MyImage} component={MyImageScreen} />
    <MoreNav.Screen name={Routes.MyAiOffice} component={MyAiOfficeScreen} />
    <MoreNav.Screen name={Routes.DocumentChat} component={DocumentChatScreen} />
  </MoreNav.Navigator>
);

// ─── Custom Tab Bar ────────────────────────────────────────────────────────────
type CustomTabBarProps = {
  state: any;
  descriptors: any;
  navigation: any;
};

const CustomTabBar: React.FC<CustomTabBarProps> = ({ state, navigation }) => {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.tabBarOuter, { paddingBottom: insets.bottom + 10 }]}>
      <GlassCard intensity="strong" style={styles.tabBar}>
        {state.routes.map((route: any, index: number) => {
          const isFocused = state.index === index;
          const tab = TABS[index];
          const activeColor = tab.color;

          const onPress = () => {
            const event = navigation.emit({
              type: "tabPress",
              target: route.key,
              canPreventDefault: true,
            });
            if (!isFocused && !event.defaultPrevented) {
              navigation.navigate(route.name);
            }
          };

          return (
            <Pressable
              key={route.key}
              onPress={onPress}
              style={styles.tabItem}
              accessibilityRole="button"
              accessibilityState={isFocused ? { selected: true } : {}}
              accessibilityLabel={tab.label}
            >
              <View
                style={[
                  styles.tabIconWrap,
                  isFocused && styles.activeIconWrap,
                ]}
              >
                <Icon
                  name={isFocused ? tab.icon : `${tab.icon}-outline`}
                  size={20}
                  color={isFocused ? activeColor : myos.textMuted}
                />
                {isFocused ? (
                  <View style={[styles.tabDot, { backgroundColor: activeColor }]} />
                ) : null}
              </View>
              <Text
                style={[
                  styles.tabLabel,
                  {
                    color: isFocused ? activeColor : myos.textMuted,
                    fontWeight: isFocused ? "700" : "500",
                  },
                ]}
              >
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </GlassCard>
    </View>
  );
};

const Tab = createBottomTabNavigator<BottomTabParamList>();

export const BottomTabs: React.FC = () => (
  <Tab.Navigator
    tabBar={(props) => <CustomTabBar {...props} />}
    screenOptions={{ headerShown: false }}
  >
    <Tab.Screen name={Routes.TabDashboard} component={DashboardStack} />
    <Tab.Screen name={Routes.TabMoney}     component={MoneyStack} />
    <Tab.Screen name={Routes.TabVault}     component={VaultStack} />
    <Tab.Screen name={Routes.TabPlan}      component={PlanStack} />
    <Tab.Screen name={Routes.TabMore}      component={MoreStack} />
  </Tab.Navigator>
);

const styles = StyleSheet.create({
  tabBarOuter: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 16,
    paddingTop: 4,
    backgroundColor: "transparent",
  },
  tabBar: {
    flexDirection: "row",
    borderRadius: 28,
    paddingVertical: 7,
    paddingHorizontal: 6,
    backgroundColor: myos.glass,
    borderColor: myos.accentBorder,
    shadowColor: myos.accent,
    shadowOpacity: 0.24,
    shadowRadius: 20,
    elevation: 12,
  },
  tabItem: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
    paddingVertical: 3,
  },
  tabIconWrap: {
    width: 48,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    borderRadius: 14,
  },
  activeIconWrap: {
    backgroundColor: myos.accentWash,
    borderWidth: 1,
    borderColor: myos.accentBorder,
  },
  tabDot: {
    position: "absolute",
    bottom: -1,
    width: 4,
    height: 4,
    borderRadius: 2,
  },
  tabLabel: {
    fontSize: myos.font.nav,
    letterSpacing: 0.2,
  },
});

export default BottomTabs;
