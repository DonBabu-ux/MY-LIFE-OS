import { getDb } from "../client";
import { uuidv4 } from "../../security/uuid";

export interface SavingsGoalRow {
  id: string;
  title: string;
  category: string;
  target_value: number;
  current_value: number;
  unit: string | null;
  deadline: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface SavingsContributionRow {
  id: string;
  goal_id: string;
  amount_minor: number;
  currency: string;
  note: string | null;
  created_at: string;
}

export interface SavingsSummary {
  goalCount: number;
  targetMinor: number;
  currentMinor: number;
  goals: SavingsGoalRow[];
}

const mapGoal = (row: SavingsGoalRow): SavingsGoalRow => ({
  ...row,
  target_value: Number(row.target_value ?? 0),
  current_value: Number(row.current_value ?? 0),
});

export const savingsRepository = {
  all(): SavingsGoalRow[] {
    const result = getDb().executeSync(
      `SELECT * FROM goals WHERE category = 'savings' ORDER BY created_at DESC`,
    );
    return ((result.rows ?? []) as unknown as SavingsGoalRow[]).map(mapGoal);
  },

  summary(): SavingsSummary {
    const goals = this.all();
    return {
      goalCount: goals.length,
      targetMinor: goals.reduce((sum, goal) => sum + goal.target_value, 0),
      currentMinor: goals.reduce((sum, goal) => sum + goal.current_value, 0),
      goals,
    };
  },

  createGoal(input: {
    title: string;
    targetMinor: number;
    deadline?: string | null;
    notes?: string | null;
    currency?: string;
  }): SavingsGoalRow {
    const id = uuidv4();
    const now = new Date().toISOString();
    getDb().executeSync(
      `INSERT INTO goals
         (id, title, category, target_value, current_value, unit, deadline, notes, created_at, updated_at)
       VALUES (?, ?, 'savings', ?, 0, ?, ?, ?, ?, ?)`,
      [
        id,
        input.title.trim(),
        Math.max(0, Math.round(input.targetMinor)),
        input.currency ?? "KES",
        input.deadline ?? null,
        input.notes ?? null,
        now,
        now,
      ],
    );
    return this.all().find((goal) => goal.id === id) as SavingsGoalRow;
  },

  contribute(goalId: string, amountMinor: number, note?: string | null): void {
    const amount = Math.max(0, Math.round(amountMinor));
    if (amount <= 0) return;
    const now = new Date().toISOString();
    getDb().executeSync(
      `INSERT INTO savings_contributions (id, goal_id, amount_minor, currency, note, created_at)
       VALUES (?, ?, ?, 'KES', ?, ?)`,
      [uuidv4(), goalId, amount, note ?? null, now],
    );
    getDb().executeSync(
      `UPDATE goals SET current_value = current_value + ?, updated_at = ? WHERE id = ?`,
      [amount, now, goalId],
    );
  },

  contributions(goalId: string): SavingsContributionRow[] {
    const result = getDb().executeSync(
      `SELECT * FROM savings_contributions WHERE goal_id = ? ORDER BY created_at DESC`,
      [goalId],
    );
    return (result.rows ?? []) as unknown as SavingsContributionRow[];
  },

  removeGoal(goalId: string): void {
    getDb().executeSync(`DELETE FROM goals WHERE id = ?`, [goalId]);
  },
};
