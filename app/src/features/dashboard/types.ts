export interface DashboardRecentTransaction {
  id: string;
  merchant: string;
  description: string;
  amountMinor: number;
  type: "income" | "expense";
  category: string;
  categoryId: string | null;
  date: string;
  time: string;
}

export interface DashboardData {
  greeting: string;
  formattedDate: string;
  mpesa: {
    /** No authorized balance source exists in this build; never fabricated. */
    status: "unavailable" | "recorded";
    balanceMinor: number | null;
    updatedAt: string | null;
  };
  money: {
    spentTodayMinor: number;
    receivedTodayMinor: number;
    netCashFlowMinor: number;
    largestExpenseMinor: number;
    transactionCountToday: number;
    currency: string;
    monthlySpentMinor: number;
    monthlyBudgetMinor: number;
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
