import { BaseEntity } from "./Common";

export type InvestmentType = "stocks" | "crypto" | "funds" | "bonds" | "other";
export type InvestmentHistoryKind = "contribution" | "withdrawal" | "valuation";

export interface Investment extends BaseEntity {
  name: string;
  type: InvestmentType;
  invested_minor: number;
  current_value_minor: number;
  currency: string;
  notes?: string | null;
}

export interface InvestmentHistory {
  id: string;
  investment_id: string;
  kind: InvestmentHistoryKind;
  amount_minor: number;
  note?: string | null;
  created_at: string;
}
