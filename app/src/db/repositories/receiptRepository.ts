import { getDb } from '../client';
import { BaseRepository } from './BaseRepository';
import type { ReceiptRow } from '../types';

export class ReceiptRepository extends BaseRepository<ReceiptRow> {
  constructor() {
    super('receipts', { softDelete: false });
  }

  findRecent(limit = 10): ReceiptRow[] {
    const result = getDb().executeSync(
      `SELECT * FROM receipts
       ORDER BY COALESCE(occurred_at, created_at) DESC
       LIMIT ?`,
      [limit],
    );
    return (result.rows ?? []) as unknown as ReceiptRow[];
  }

  findByDedupHash(hash: string): ReceiptRow | null {
    const result = getDb().executeSync(
      `SELECT * FROM receipts WHERE dedup_hash = ? LIMIT 1`,
      [hash],
    );
    return ((result.rows?.[0] ?? null) as unknown as ReceiptRow) ?? null;
  }

  search(query: string, limit = 50): ReceiptRow[] {
    const like = `%${query}%`;
    const result = getDb().executeSync(
      `SELECT * FROM receipts
       WHERE merchant LIKE ? OR extracted_text LIKE ? OR reference LIKE ?
       ORDER BY COALESCE(occurred_at, created_at) DESC
       LIMIT ?`,
      [like, like, like, limit],
    );
    return (result.rows ?? []) as unknown as ReceiptRow[];
  }
}

export const receiptRepository = new ReceiptRepository();
