import { mapCategoryRow, mapTransactionRow } from "../services/financePersistence";
import type { CategoryRow, TransactionRow } from "@db/types";

describe("finance persistence mapping", () => {
  const base = {
    id: "tx-1",
    type: "expense" as const,
    amount_minor: 12345,
    currency: "KES",
    occurred_at: "2026-01-10T09:00:00.000Z",
    merchant: "Test merchant",
    source: "manual" as const,
    sync_state: "local_only" as const,
    version: 1,
    created_at: "2026-01-10T09:00:00.000Z",
    updated_at: "2026-01-10T09:00:00.000Z",
  } satisfies TransactionRow;

  it("maps a database row to the UI transaction shape", () => {
    const mapped = mapTransactionRow(base);
    expect(mapped.amount_minor).toBe(12345);
    expect(mapped.merchant).toBe("Test merchant");
    expect(mapped.deleted_at).toBeNull();
  });

  it("maps system flags and optional fields", () => {
    const category: CategoryRow = {
      id: "cat-1",
      name: "Food",
      kind: "expense",
      icon: null,
      color: null,
      is_system: 1,
      sort_order: 2,
      created_at: "2026-01-01T00:00:00.000Z",
      updated_at: "2026-01-01T00:00:00.000Z",
    };
    const mapped = mapCategoryRow(category);
    expect(mapped.is_system).toBe(true);
    expect(mapped.sort_order).toBe(2);
  });
});
