import { BaseEntity } from "./Common";

export interface SavingsGoal extends BaseEntity {
  title: string;
  category: "savings";
  target_minor: number;
  current_minor: number;
  currency: string;
  deadline?: string | null;
  notes?: string | null;
}

export interface SavingsContribution {
  id: string;
  goal_id: string;
  amount_minor: number;
  currency: string;
  note?: string | null;
  created_at: string;
}
