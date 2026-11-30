import type { NavigatorScreenParams } from "@react-navigation/native";
import type { RouteName } from "./routes";

// ---------- Param lists ----------

export type RootStackParamList = {
  Lock: undefined;
  Onboarding: undefined;
  Main: NavigatorScreenParams<BottomTabParamList>;
  Settings: undefined;
  Updates: undefined;
  Search: undefined;
  NotFound: undefined;
  Playground: undefined;
};

export type BottomTabParamList = {
  TabDashboard: NavigatorScreenParams<DashboardStackParamList>;
  TabMoney: NavigatorScreenParams<MoneyStackParamList>;
  TabVault: NavigatorScreenParams<VaultStackParamList>;
  TabPlan: NavigatorScreenParams<PlanStackParamList>;
  TabMore: NavigatorScreenParams<MoreStackParamList>;
};

export type DashboardStackParamList = {
  DashboardHome: undefined;
};

export type MoneyStackParamList = {
  FinanceHome: undefined;
  Budgets: undefined;
  Savings: undefined;
  Investments: undefined;
  RecurringIncome: undefined;
  TransactionsList: undefined;
  TransactionDetail: { id: string };
  AddTransaction: undefined;
  ReceiptsList: undefined;
  ReceiptDetail: { id: string };
  ReceiptImport: undefined;
  ShoppingLists: undefined;
  ShoppingListDetail: { id: string };
  PriceHistory: { itemKey: string; itemName: string };
};

export type VaultStackParamList = {
  VaultHome: undefined;
  NotesList: undefined;
  NoteEditor: { id?: string };
  TagsManager: undefined;
  DiaryTimeline: undefined;
  DiaryCalendar: undefined;
  DiaryEditor: { id?: string };
};

export type PlanStackParamList = {
  PlanHome: undefined;
  Events: undefined;
  Reminders: undefined;
  DayView: undefined;
  TaskDetail: { id?: string } | undefined;
  Upcoming: undefined;
};

export type MoreStackParamList = {
  MoreHub: undefined;
  Profile: undefined;
  Permissions: undefined;
  UsageDashboard: undefined;
  AppDetail: { appId: string };
  FocusRules: undefined;
  ActivityDashboard: undefined;
  ActivityHistory: undefined;
  ContactsList: undefined;
  ContactDetail: { id: string };
  DuplicateReview: undefined;
  CallerId: undefined;
  RecentCalls: undefined;
  CallerProfile: { number: string; name?: string };
  SpamReports: undefined;
  ReferralHome: undefined;
  AiStudio: undefined;
  AiRecorder: undefined;
  AiScanner: undefined;
  AiAssistant: undefined;
  AiPdfStudio: undefined;
  AiStudyCentre: undefined;
  AiLibrary: undefined;
  AiModelManager: undefined;
  OfficeHome: undefined;
  MyPdfStudio: { id?: string } | undefined;
  MyFiles: undefined;
  OfficeDocument: { id: string };
  OfficeEditor: { id: string };
  MyOfficeWriter: undefined;
  MySheets: { id?: string } | undefined;
  MySlides: undefined;
  SlidesEditor: { id?: string };
  SlidesPresenter: { id: string };
  MyImage: undefined;
  MyAiOffice: undefined;
  DocumentChat: { id?: string };
};

// ---------- Global augmentation ----------
// Makes navigation.navigate() and useNavigation() type-safe everywhere.

declare global {
  namespace ReactNavigation {
    interface RootParamList extends RootStackParamList {}
  }
}

export type { RouteName };
