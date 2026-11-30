/**
 * Route name constants. Use these instead of string literals.
 * Example: navigation.navigate(Routes.TransactionDetail, { id })
 */
export const Routes = {
  // Root stack
  Lock: "Lock",
  Onboarding: "Onboarding",
  Main: "Main",
  Settings: "Settings",
  Updates: "Updates",
  Search: "Search",
  NotFound: "NotFound",
  Playground: "Playground",

  // Bottom tabs
  TabDashboard: "TabDashboard",
  TabMoney: "TabMoney",
  TabVault: "TabVault",
  TabPlan: "TabPlan",
  TabMore: "TabMore",

  // Dashboard stack
  DashboardHome: "DashboardHome",

  // Money stack
  FinanceHome: "FinanceHome",
  Budgets: "Budgets",
  Savings: "Savings",
  Investments: "Investments",
  RecurringIncome: "RecurringIncome",
  TransactionsList: "TransactionsList",
  TransactionDetail: "TransactionDetail",
  AddTransaction: "AddTransaction",
  ReceiptsList: "ReceiptsList",
  ReceiptDetail: "ReceiptDetail",
  ReceiptImport: "ReceiptImport",
  ShoppingLists: "ShoppingLists",
  ShoppingListDetail: "ShoppingListDetail",
  PriceHistory: "PriceHistory",

  // Vault stack
  VaultHome: "VaultHome",
  NotesList: "NotesList",
  NoteEditor: "NoteEditor",
  TagsManager: "TagsManager",
  DiaryTimeline: "DiaryTimeline",
  DiaryCalendar: "DiaryCalendar",
  DiaryEditor: "DiaryEditor",

  // Plan stack
  PlanHome: "PlanHome",
  Events: "Events",
  Reminders: "Reminders",
  DayView: "DayView",
  TaskDetail: "TaskDetail",
  Upcoming: "Upcoming",

  // More stack
  MoreHub: "MoreHub",
  Profile: "Profile",
  Permissions: "Permissions",
  UsageDashboard: "UsageDashboard",
  AppDetail: "AppDetail",
  FocusRules: "FocusRules",
  ActivityDashboard: "ActivityDashboard",
  ActivityHistory: "ActivityHistory",
  ContactsList: "ContactsList",
  ContactDetail: "ContactDetail",
  DuplicateReview: "DuplicateReview",
  CallerId: "CallerId",
  RecentCalls: "RecentCalls",
  CallerProfile: "CallerProfile",
  SpamReports: "SpamReports",
  ReferralHome: "ReferralHome",

  // MyAI Studio stack
  AiStudio: "AiStudio",
  AiRecorder: "AiRecorder",
  AiScanner: "AiScanner",
  AiAssistant: "AiAssistant",
  AiPdfStudio: "AiPdfStudio",
  AiStudyCentre: "AiStudyCentre",
  AiLibrary: "AiLibrary",
  AiModelManager: "AiModelManager",

  // MyOffice stack
  OfficeHome: "OfficeHome",
  MyPdfStudio: "MyPdfStudio",
  MyFiles: "MyFiles",
  OfficeDocument: "OfficeDocument",
  OfficeEditor: "OfficeEditor",
  MyOfficeWriter: "MyOfficeWriter",
  MySheets: "MySheets",
  MySlides: "MySlides",
  SlidesEditor: "SlidesEditor",
  SlidesPresenter: "SlidesPresenter",
  MyImage: "MyImage",
  MyAiOffice: "MyAiOffice",
  DocumentChat: "DocumentChat",
} as const;

export type RouteName = typeof Routes[keyof typeof Routes];
