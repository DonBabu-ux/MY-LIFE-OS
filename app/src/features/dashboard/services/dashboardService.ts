import { transactionRepository } from '../../../db/repositories/transactionRepository';
import { taskRepository } from '../../../db/repositories/taskRepository';
import { noteRepository } from '../../../db/repositories/noteRepository';
import { diaryRepository } from '../../../db/repositories/diaryRepository';
import { receiptRepository } from '../../../db/repositories/receiptRepository';
import { shoppingRepository } from '../../../db/repositories/shoppingRepository';
import { usageRepository } from '../../../db/repositories/usageRepository';
import { activityRepository } from '../../../db/repositories/activityRepository';
import { settingsRepository } from '../../../db/repositories/settingsRepository';
import { categoryRepository } from '../../../db/repositories/categoryRepository';
import type { DashboardData, DashboardRecentTransaction } from '../types';

const dayKey = (date: Date): string => date.toISOString().slice(0, 10);

const greetingFor = (date: Date): string => {
  const hour = date.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
};

const formatDate = (date: Date): string =>
  date.toLocaleDateString(undefined, {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
  });

const formatTime = (iso: string): string =>
  new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

const appLabel = (packageName: string): string => {
  const segment = packageName.split('.').pop() ?? packageName;
  return segment.charAt(0).toUpperCase() + segment.slice(1);
};

const appIcon = (packageName: string): string => {
  const name = packageName.toLowerCase();
  if (name.includes('whatsapp') || name.includes('telegram') || name.includes('messenger')) return 'chatbubble-outline';
  if (name.includes('camera')) return 'camera-outline';
  if (name.includes('map')) return 'map-outline';
  if (name.includes('music') || name.includes('youtube')) return 'play-circle-outline';
  return 'apps-outline';
};

/**
 * Builds the Home dashboard from local SQLite records only.
 * No network, no mock values. Missing data is represented as zero/empty.
 */
export const loadDashboard = (): DashboardData => {
  const now = new Date();
  const today = dayKey(now);
  const name = settingsRepository.get('preferredName', 'there') ?? 'there';
  const currency = settingsRepository.get('currency', 'KES') ?? 'KES';

  const money = transactionRepository.daySummary(today);
  const transactionCountToday = transactionRepository.countForDay(today);
  const recent = transactionRepository.findRecent(5);
  const categories = categoryRepository.all();
  const categoryName = (id?: string | null): string =>
    categories.find((category) => category.id === id)?.name ?? 'Uncategorized';

  const recentTransactions: DashboardRecentTransaction[] = recent.map((tx) => ({
    id: tx.id,
    merchant: tx.merchant || tx.description || categoryName(tx.category_id),
    description: tx.description ?? '',
    amountMinor: Number(tx.amount_minor ?? 0),
    type: tx.type === 'income' ? 'income' : 'expense',
    category: categoryName(tx.category_id),
    categoryId: tx.category_id ?? null,
    date: tx.occurred_at,
    time: formatTime(tx.occurred_at),
  }));

  const monthStart = `${today.slice(0, 7)}-01`;
  const monthTotals = transactionRepository.categoryTotals(monthStart, today);
  const monthSpent = monthTotals.reduce((sum, row) => sum + row.totalMinor, 0);
  const monthlyBudgetMinor = Number(settingsRepository.get('monthlyBudgetMinor', '0') ?? 0);
  const monthlyBudgetSpentPercent = monthlyBudgetMinor > 0
    ? Math.min(1, monthSpent / monthlyBudgetMinor)
    : 0;

  // No authorized M-PESA balance API exists in this build. A previously
  // recorded value is shown only as a stale, locally recorded balance.
  const recordedBalance = Number(settingsRepository.get('mpesaBalanceMinor', '') ?? '');
  const balanceMinor = Number.isFinite(recordedBalance) && settingsRepository.get('mpesaBalanceMinor', '') !== ''
    ? recordedBalance
    : null;
  const balanceUpdatedAt = settingsRepository.get('mpesaBalanceUpdatedAt', '') || null;

  const tasksToday = taskRepository.countForDay(today);
  const nextTaskRow = taskRepository.findNext();
  const overdueCount = taskRepository.findOverdue(now.toISOString()).length;

  const usage = usageRepository.summaryForDate(today);
  const activity = activityRepository.summaryForDate(today);
  const shopping = shoppingRepository.summary();
  const lists = shoppingRepository.findLists();
  const openList = lists.find((list) => list.status === 'open') ?? null;

  const recentNote = noteRepository.findRecent(1)[0] ?? null;
  const recentReceipt = receiptRepository.findRecent(1)[0] ?? null;
  const latestDiary = diaryRepository.findRecent(1)[0] ?? null;

  return {
    greeting: `${greetingFor(now)}, ${name}`,
    formattedDate: formatDate(now),
    mpesa: {
      status: balanceMinor === null ? 'unavailable' : 'recorded',
      balanceMinor,
      updatedAt: balanceUpdatedAt,
    },
    money: {
      spentTodayMinor: money.spentMinor,
      receivedTodayMinor: money.receivedMinor,
      netCashFlowMinor: money.netMinor,
      largestExpenseMinor: money.largestExpenseMinor,
      transactionCountToday,
      currency,
      monthlySpentMinor: monthSpent,
      monthlyBudgetMinor,
      monthlyBudgetSpentPercent,
      recentTransactions,
    },
    planner: {
      overdueCount,
      nextTask: nextTaskRow
        ? {
            id: nextTaskRow.id,
            title: nextTaskRow.title,
            time: nextTaskRow.due_at ? formatTime(nextTaskRow.due_at) : 'Anytime',
            priority: Number(nextTaskRow.priority ?? 1),
          }
        : null,
      totalToday: tasksToday.total,
      completedToday: tasksToday.completed,
    },
    phoneUsage: {
      screenTimeMinutes: usage.screenTimeMinutes,
      screenTimeTargetMinutes: Number(settingsRepository.get('dailyScreenTimeTargetMinutes', '300') ?? 300),
      topApp: usage.topApp
        ? {
            name: appLabel(usage.topApp.packageName),
            durationMinutes: usage.topApp.durationMinutes,
            icon: appIcon(usage.topApp.packageName),
          }
        : null,
      trend: [],
      source: usage.topApp || usage.screenTimeMinutes > 0 ? 'device' : 'unavailable',
    },
    activity: {
      steps: activity.steps,
      stepsTarget: Number(settingsRepository.get('dailyStepsTarget', '10000') ?? 10000),
      distanceKm: Number((activity.distance_m / 1000).toFixed(1)),
      activeMinutes: Math.round(activity.active_ms / 60000),
      source: activity.steps > 0 ? 'device' : 'unavailable',
    },
    shopping: {
      openListCount: shopping.openListCount,
      openItemCount: shopping.openItemCount,
      estimatedTotalMinor: shopping.estimatedTotalMinor,
      actualTotalMinor: shopping.actualTotalMinor,
      nextList: openList ? { name: openList.name, itemsLeft: shopping.openItemCount } : null,
    },
    vault: {
      recentNote: recentNote
        ? {
            id: recentNote.id,
            title: recentNote.title || 'Untitled note',
            updatedAt: formatTime(recentNote.updated_at),
          }
        : { id: '', title: 'No notes yet', updatedAt: 'Start writing' },
      recentReceipt: recentReceipt
        ? {
            id: recentReceipt.id,
            merchant: recentReceipt.merchant || 'Unlabelled receipt',
            amountMinor: Number(recentReceipt.amount_minor ?? 0),
            date: recentReceipt.occurred_at ? formatTime(recentReceipt.occurred_at) : 'Recently',
          }
        : { id: '', merchant: 'No receipts yet', amountMinor: 0, date: 'Import one' },
      latestDiary: latestDiary
        ? {
            id: latestDiary.id,
            title: latestDiary.title || 'Untitled entry',
            entryDate: latestDiary.entry_date,
          }
        : null,
    },
  };
};
