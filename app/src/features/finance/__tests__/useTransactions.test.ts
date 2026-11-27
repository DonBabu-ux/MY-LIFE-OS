import { useFinanceStore } from "../state/financeSlice";
import type { Transaction } from "@shared/entities";

const transaction = (overrides: Partial<Transaction> = {}): Transaction => ({
  id: "tx-test",
  type: "expense",
  amount_minor: 10000,
  currency: "KES",
  occurred_at: new Date().toISOString(),
  merchant: "Local shop",
  source: "manual",
  sync_state: "local_only",
  version: 1,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
  ...overrides,
});

describe("finance store selectors", () => {
  it("filters by type and search query", () => {
    useFinanceStore.setState({
      transactions: [
        transaction({ id: "a", type: "expense", merchant: "Java House" }),
        transaction({ id: "b", type: "income", merchant: "Salary" }),
      ],
      filter: { type: "expense", search: "java" },
    });
    const results = useFinanceStore.getState().getFilteredTransactions();
    expect(results.map((item) => item.id)).toEqual(["a"]);
  });

  it("computes a real cashflow summary from stored rows", () => {
    const now = new Date().toISOString();
    useFinanceStore.setState({
      transactions: [
        transaction({ id: "income", type: "income", amount_minor: 50000, occurred_at: now }),
        transaction({ id: "expense", type: "expense", amount_minor: 12500, occurred_at: now }),
      ],
    });
    const summary = useFinanceStore.getState().getSummary();
    expect(summary.todayIncome).toBe(50000);
    expect(summary.todayExpense).toBe(12500);
    expect(summary.netCashflow).toBe(37500);
  });
});
