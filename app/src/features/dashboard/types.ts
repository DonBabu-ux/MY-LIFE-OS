export interface DashboardRecentTransaction {
  id: string;
  merchant: string;
  amountMinor: number;
  type: "income" | "expense";
  category: string;
  time: string;
}

export interface DashboardData {
  greeting: string;
  formattedDate: string;
  money: {
    spentTodayMinor: number;
    receivedTodayMinor: number;
    netCashFlowMinor: number;
    largestExpenseMinor: number;
    currency: string;
    monthlyBudgetSpentPercent: number;
    recentTransactions: DashboardRecentTransaction[];
  };
  planner: {
    overdueCount: number;
    nextTask: {
      id: string;
      title: string;
      time: string;
      priority: number;
    } | null;
    totalToday: number;
    completedToday: number;
  };
  phoneUsage: {
    screenTimeMinutes: number;
    screenTimeTargetMinutes: number;
    topApp: {
      name: string;
      durationMinutes: number;
      icon: string;
    } | null;
    trend: number[];
    source: "device" | "unavailable";
  };
  activity: {
    steps: number;
    stepsTarget: number;
    distanceKm: number;
    activeMinutes: number;
    source: "device" | "manual" | "unavailable";
  };
  shopping: {
    openListCount: number;
    openItemCount: number;
    estimatedTotalMinor: number;
    actualTotalMinor: number;
    nextList: {
      name: string;
      itemsLeft: number;
    } | null;
  };
  vault: {
    recentNote: {
      id: string;
      title: string;
      updatedAt: string;
    };
    recentReceipt: {
      id: string;
      merchant: string;
      amountMinor: number;
      date: string;
    };
    latestDiary: {
      id: string;
      title: string;
      entryDate: string;
    } | null;
  };
}
