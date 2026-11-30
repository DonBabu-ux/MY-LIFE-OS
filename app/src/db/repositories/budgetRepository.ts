import { getDb } from "../client";
import type { BudgetHistoryRow, BudgetRow } from "../types";
import { uuidv4 } from "../../security/uuid";

export interface BudgetUpsert {
  id?: string;
  categoryId: string | null;
  amountMinor: number;
  currency?: string;
  note?: string | null;
}

export const budgetRepository = {
  all(): BudgetRow[] {
    const result = getDb().executeSync(
      `SELECT * FROM budgets WHERE deleted_at IS NULL ORDER BY created_at ASC`,
    );
    return (result.rows ?? []) as unknown as BudgetRow[];
  },

  find(categoryId: string | null): BudgetRow | null {
    const result = getDb().executeSync(
      `SELECT * FROM budgets
       WHERE deleted_at IS NULL
         AND ((? IS NULL AND category_id IS NULL) OR category_id = ?)
       LIMIT 1`,
      [categoryId, categoryId],
    );
    return ((result.rows?.[0] ?? null) as unknown as BudgetRow | null) ?? null;
  },

  upsert(input: BudgetUpsert): BudgetRow {
    const now = new Date().toISOString();
    const existing = this.find(input.categoryId);
    const id = input.id ?? existing?.id ?? uuidv4();
    const currency = input.currency ?? "KES";
    const note = input.note ?? null;

    if (existing) {
      getDb().executeSync(
        `UPDATE budgets SET amount_minor = ?, currency = ?, note = ?, updated_at = ? WHERE id = ?`,
        [input.amountMinor, currency, note, now, id],
      );
    } else {
      getDb().executeSync(
        `INSERT INTO budgets
           (id, category_id, period, amount_minor, currency, note, created_at, updated_at, deleted_at)
         VALUES (?, ?, 'monthly', ?, ?, ?, ?, ?, NULL)`,
        [id, input.categoryId, input.amountMinor, currency, note, now, now],
      );
    }

    getDb().executeSync(
      `INSERT INTO budget_history (id, budget_id, amount_minor, changed_at, note)
       VALUES (?, ?, ?, ?, ?)`,
      [uuidv4(), id, input.amountMinor, now, note],
    );

    return this.find(input.categoryId) as BudgetRow;
  },

  remove(id: string): void {
    const now = new Date().toISOString();
    getDb().executeSync(`UPDATE budgets SET deleted_at = ?, updated_at = ? WHERE id = ?`, [now, now, id]);
  },

  history(budgetId: string): BudgetHistoryRow[] {
    const result = getDb().executeSync(
      `SELECT * FROM budget_history WHERE budget_id = ? ORDER BY changed_at DESC`,
      [budgetId],
    );
    return (result.rows ?? []) as unknown as BudgetHistoryRow[];
  },

  /** Migrates the legacy monthlyBudgetMinor setting into an overall budget once. */
  ensureLegacyMonthlyBudget(): BudgetRow | null {
    if (this.find(null)) return this.find(null);
    const raw = getDb().executeSync(`SELECT value FROM settings WHERE key = 'monthlyBudgetMinor' LIMIT 1`);
    const value = Number((raw.rows?.[0] as unknown as { value?: string } | undefined)?.value ?? 0);
    if (!Number.isFinite(value) || value <= 0) return null;
    return this.upsert({ categoryId: null, amountMinor: Math.round(value) });
  },
};
