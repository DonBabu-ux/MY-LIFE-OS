import { getDb } from '../client';
import { BaseRepository } from './BaseRepository';
import type { TransactionRow } from '../types';

export interface DayMoneySummary {
  receivedMinor: number;
  spentMinor: number;
  netMinor: number;
  largestExpenseMinor: number;
}

export interface CategoryTotal {
  categoryId: string | null;
  totalMinor: number;
}

export class TransactionRepository extends BaseRepository<TransactionRow> {
  constructor() {
    super('transactions');
  }

  findRecent(limit = 20): TransactionRow[] {
    const result = getDb().executeSync(
      `SELECT * FROM transactions
       WHERE deleted_at IS NULL
       ORDER BY occurred_at DESC
       LIMIT ?`,
      [limit],
    );
    return (result.rows ?? []) as unknown as TransactionRow[];
  }

  countForDay(day: string): number {
    const result = getDb().executeSync(
      `SELECT COUNT(*) AS count FROM transactions
       WHERE deleted_at IS NULL AND substr(occurred_at, 1, 10) = ?`,
      [day],
    );
    const row = (result.rows?.[0] ?? {}) as Record<string, number>;
    return Number(row.count ?? 0);
  }

  findByDate(day: string): TransactionRow[] {
    const result = getDb().executeSync(
      `SELECT * FROM transactions
       WHERE deleted_at IS NULL AND substr(occurred_at, 1, 10) = ?
       ORDER BY occurred_at DESC`,
      [day],
    );
    return (result.rows ?? []) as unknown as TransactionRow[];
  }

  daySummary(day: string): DayMoneySummary {
    const result = getDb().executeSync(
      `SELECT
         COALESCE(SUM(CASE WHEN type = 'income' THEN amount_minor ELSE 0 END), 0) AS received,
         COALESCE(SUM(CASE WHEN type IN ('expense', 'withdrawal') THEN amount_minor ELSE 0 END), 0) AS spent,
         COALESCE(MAX(CASE WHEN type IN ('expense', 'withdrawal') THEN amount_minor END), 0) AS largest
       FROM transactions
       WHERE deleted_at IS NULL AND substr(occurred_at, 1, 10) = ?`,
      [day],
    );
    const row = (result.rows?.[0] ?? {}) as Record<string, number>;
    const receivedMinor = Number(row.received ?? 0);
    const spentMinor = Number(row.spent ?? 0);
    return {
      receivedMinor,
      spentMinor,
      netMinor: receivedMinor - spentMinor,
      largestExpenseMinor: Number(row.largest ?? 0),
    };
  }

  categoryTotals(startDay: string, endDay: string): CategoryTotal[] {
    const result = getDb().executeSync(
      `SELECT category_id AS categoryId, SUM(amount_minor) AS totalMinor
       FROM transactions
       WHERE deleted_at IS NULL
         AND type IN ('expense', 'withdrawal')
         AND substr(occurred_at, 1, 10) BETWEEN ? AND ?
       GROUP BY category_id
       ORDER BY totalMinor DESC`,
      [startDay, endDay],
    );
    return ((result.rows ?? []) as unknown as Array<Record<string, any>>).map((row) => ({
      categoryId: row.categoryId ?? null,
      totalMinor: Number(row.totalMinor ?? 0),
    }));
  }
}

export const transactionRepository = new TransactionRepository();
