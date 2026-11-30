import { BaseEntity } from "./Common";

export type BudgetPeriod = "monthly";

export interface Budget extends BaseEntity {
  /** null means the overall monthly budget. */
  category_id: string | null;
  period: BudgetPeriod;
  amount_minor: number;
  currency: string;
  note?: string | null;
}

export interface BudgetHistory {
  id: string;
  budget_id: string;
  amount_minor: number;
  changed_at: string;
  note?: string | null;
}
