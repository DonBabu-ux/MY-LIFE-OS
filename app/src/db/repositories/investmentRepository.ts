import { getDb } from "../client";
import { uuidv4 } from "../../security/uuid";
import type { InvestmentHistoryRow, InvestmentRow } from "../types";

export interface InvestmentUpsert {
  id?: string;
  name: string;
  type: InvestmentRow["type"];
  investedMinor: number;
  currentValueMinor?: number;
  currency?: string;
  notes?: string | null;
}

export const investmentRepository = {
  all(): InvestmentRow[] {
    const result = getDb().executeSync(
      `SELECT * FROM investments WHERE deleted_at IS NULL ORDER BY created_at DESC`,
    );
    return ((result.rows ?? []) as unknown as InvestmentRow[]).map((row) => ({
      ...row,
      invested_minor: Number(row.invested_minor ?? 0),
      current_value_minor: Number(row.current_value_minor ?? 0),
    }));
  },

  create(input: InvestmentUpsert): InvestmentRow {
    const id = input.id ?? uuidv4();
    const now = new Date().toISOString();
    getDb().executeSync(
      `INSERT INTO investments
         (id, name, type, invested_minor, current_value_minor, currency, notes, created_at, updated_at, deleted_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
      [
        id,
        input.name.trim(),
        input.type,
        Math.max(0, Math.round(input.investedMinor)),
        Math.max(0, Math.round(input.currentValueMinor ?? input.investedMinor)),
        input.currency ?? "KES",
        input.notes ?? null,
        now,
        now,
      ],
    );
    return this.all().find((item) => item.id === id) as InvestmentRow;
  },

  recordEvent(input: {
    investmentId: string;
    kind: InvestmentHistoryRow["kind"];
    amountMinor: number;
    note?: string | null;
  }): void {
    const amount = Math.max(0, Math.round(input.amountMinor));
    const now = new Date().toISOString();
    getDb().executeSync(
      `INSERT INTO investment_history (id, investment_id, kind, amount_minor, note, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [uuidv4(), input.investmentId, input.kind, amount, input.note ?? null, now],
    );

    if (input.kind === "valuation") {
      getDb().executeSync(
        `UPDATE investments SET current_value_minor = ?, updated_at = ? WHERE id = ?`,
        [amount, now, input.investmentId],
      );
    } else {
      const delta = input.kind === "contribution" ? amount : -amount;
      getDb().executeSync(
        `UPDATE investments
         SET invested_minor = MAX(0, invested_minor + ?), updated_at = ? WHERE id = ?`,
        [delta, now, input.investmentId],
      );
    }
  },

  history(investmentId: string): InvestmentHistoryRow[] {
    const result = getDb().executeSync(
      `SELECT * FROM investment_history WHERE investment_id = ? ORDER BY created_at DESC`,
      [investmentId],
    );
    return (result.rows ?? []) as unknown as InvestmentHistoryRow[];
  },

  remove(id: string): void {
    getDb().executeSync(`DELETE FROM investments WHERE id = ?`, [id]);
  },
};
