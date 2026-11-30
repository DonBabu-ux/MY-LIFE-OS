import { budgetRepository } from "../../../db/repositories/budgetRepository";
import { transactionRepository } from "../../../db/repositories/transactionRepository";
import type { BudgetRow } from "../../../db/types";

export interface BudgetStatus {
  budget: BudgetRow | null;
  categoryId: string | null;
  categoryName: string;
  spentMinor: number;
  limitMinor: number;
  percent: number;
  remainingMinor: number;
  overspent: boolean;
  historyCount: number;
}

export const loadBudgetStatuses = (startDay: string, endDay: string, categoryNames: Record<string, string>): BudgetStatus[] => {
  budgetRepository.ensureLegacyMonthlyBudget();
  const budgets = budgetRepository.all();
  const totals = transactionRepository.categoryTotals(startDay, endDay);
  const spentByCategory = new Map<string, number>();
  let totalSpent = 0;
  for (const row of totals) {
    totalSpent += row.totalMinor;
    if (row.categoryId) spentByCategory.set(row.categoryId, row.totalMinor);
  }

  return budgets.map((budget) => {
    const spentMinor = budget.category_id
      ? spentByCategory.get(budget.category_id) ?? 0
      : totalSpent;
    const limitMinor = Number(budget.amount_minor ?? 0);
    const percent = limitMinor > 0 ? spentMinor / limitMinor : 0;
    return {
      budget,
      categoryId: budget.category_id,
      categoryName: budget.category_id
        ? categoryNames[budget.category_id] ?? "Uncategorized"
        : "Overall monthly budget",
      spentMinor,
      limitMinor,
      percent,
      remainingMinor: limitMinor - spentMinor,
      overspent: limitMinor > 0 && spentMinor > limitMinor,
      historyCount: budgetRepository.history(budget.id).length,
    };
  });
};
