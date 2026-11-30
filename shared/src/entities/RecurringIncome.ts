import { BaseEntity } from "./Common";

export type RecurringIncomeFrequency = "weekly" | "monthly" | "yearly";

export interface RecurringIncome extends BaseEntity {
  source: string;
  amount_minor: number;
  currency: string;
  frequency: RecurringIncomeFrequency;
  next_date: string;
  category_id?: string | null;
  note?: string | null;
  enabled: boolean;
}
