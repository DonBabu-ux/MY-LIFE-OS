import { getDb } from "../client";

export interface SavingsGoalRow {
  id: string;
  title: string;
  category: string;
  target_value: number;
  current_value: number;
  unit: string | null;
  deadline: string | null;
}

export interface SavingsSummary {
  goalCount: number;
  targetMinor: number;
  currentMinor: number;
  goals: SavingsGoalRow[];
}

export const savingsRepository = {
  summary(): SavingsSummary {
    const result = getDb().executeSync(
      `SELECT id, title, category, target_value, current_value, unit, deadline
       FROM goals WHERE category = 'savings'
       ORDER BY created_at DESC`,
    );
    const goals = ((result.rows ?? []) as unknown as SavingsGoalRow[]).map((goal) => ({
      ...goal,
      target_value: Number(goal.target_value ?? 0),
      current_value: Number(goal.current_value ?? 0),
    }));
    return {
      goalCount: goals.length,
      targetMinor: goals.reduce((sum, goal) => sum + goal.target_value, 0),
      currentMinor: goals.reduce((sum, goal) => sum + goal.current_value, 0),
      goals,
    };
  },
};
