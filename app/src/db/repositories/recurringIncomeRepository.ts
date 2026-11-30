import { getDb } from "../client";
import { uuidv4 } from "../../security/uuid";
import type { RecurringIncomeRow } from "../types";

export interface RecurringIncomeUpsert {
  id?: string;
  source: string;
  amountMinor: number;
  currency?: string;
  frequency: RecurringIncomeRow["frequency"];
  nextDate: string;
  categoryId?: string | null;
  note?: string | null;
  enabled?: boolean;
}

const advance = (date: string, frequency: RecurringIncomeRow["frequency"]): string => {
  const value = new Date(`${date}T00:00:00.000Z`);
  if (frequency === "weekly") value.setUTCDate(value.getUTCDate() + 7);
  if (frequency === "monthly") value.setUTCMonth(value.getUTCMonth() + 1);
  if (frequency === "yearly") value.setUTCFullYear(value.getUTCFullYear() + 1);
  return value.toISOString().slice(0, 10);
};

export const recurringIncomeRepository = {
  all(): RecurringIncomeRow[] {
    const result = getDb().executeSync(
      `SELECT * FROM recurring_income WHERE deleted_at IS NULL ORDER BY next_date ASC`,
    );
    return ((result.rows ?? []) as unknown as RecurringIncomeRow[]).map((row) => ({
      ...row,
      amount_minor: Number(row.amount_minor ?? 0),
      enabled: Number(row.enabled ?? 0),
    }));
  },

  save(input: RecurringIncomeUpsert): RecurringIncomeRow {
    const now = new Date().toISOString();
    const existing = input.id ? this.all().find((row) => row.id === input.id) : null;
    const id = input.id ?? existing?.id ?? uuidv4();
    const values = [
      input.source.trim(),
      Math.round(input.amountMinor),
      input.currency ?? "KES",
      input.frequency,
      input.nextDate,
      input.categoryId ?? null,
      input.note ?? null,
      input.enabled === false ? 0 : 1,
      now,
    ];

    if (existing) {
      getDb().executeSync(
        `UPDATE recurring_income SET source=?, amount_minor=?, currency=?, frequency=?, next_date=?,
           category_id=?, note=?, enabled=?, updated_at=? WHERE id=?`,
        [...values, id],
      );
    } else {
      getDb().executeSync(
        `INSERT INTO recurring_income
           (id, source, amount_minor, currency, frequency, next_date, category_id, note, enabled, created_at, updated_at, deleted_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
        [id, ...values, now, now],
      );
    }
    return this.all().find((row) => row.id === id) as RecurringIncomeRow;
  },

  remove(id: string): void {
    const now = new Date().toISOString();
    getDb().executeSync(
      `UPDATE recurring_income SET deleted_at = ?, updated_at = ? WHERE id = ?`,
      [now, now, id],
    );
  },

  /** Posts one due occurrence into the real transactions ledger. */
  postOccurrence(id: string): void {
    const row = this.all().find((item) => item.id === id);
    if (!row || row.enabled !== 1) return;
    const now = new Date().toISOString();
    const occurredAt = `${row.next_date}T09:00:00.000Z`;

    getDb().executeSync(
      `INSERT INTO transactions
         (id, type, amount_minor, currency, occurred_at, merchant, reference, description,
          category_id, source, sync_state, version, created_at, updated_at, deleted_at)
       VALUES (?, 'income', ?, ?, ?, ?, ?, ?, ?, 'manual', 'local_only', 1, ?, ?, NULL)`,
      [
        uuidv4(),
        row.amount_minor,
        row.currency,
        occurredAt,
        row.source,
        `Recurring income ${row.id}`,
        row.note ?? null,
        row.category_id,
        now,
        now,
      ],
    );

    getDb().executeSync(
      `UPDATE recurring_income SET next_date = ?, updated_at = ? WHERE id = ?`,
      [advance(row.next_date, row.frequency), now, id],
    );
  },
};
