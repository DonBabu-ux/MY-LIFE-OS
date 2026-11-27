import { getDb } from '../client';
import { BaseRepository } from './BaseRepository';
import type { DiaryEntryRow } from '../types';

export class DiaryRepository extends BaseRepository<DiaryEntryRow> {
  constructor() {
    super('diary_entries', { softDelete: false });
  }

  findRecent(limit = 10): DiaryEntryRow[] {
    const result = getDb().executeSync(
      `SELECT * FROM diary_entries
       ORDER BY entry_date DESC, created_at DESC
       LIMIT ?`,
      [limit],
    );
    return (result.rows ?? []) as unknown as DiaryEntryRow[];
  }

  findByDate(day: string): DiaryEntryRow | null {
    const result = getDb().executeSync(
      `SELECT * FROM diary_entries WHERE entry_date = ? LIMIT 1`,
      [day],
    );
    return ((result.rows?.[0] ?? null) as unknown as DiaryEntryRow) ?? null;
  }

  search(query: string, limit = 50): DiaryEntryRow[] {
    const like = `%${query}%`;
    const result = getDb().executeSync(
      `SELECT * FROM diary_entries
       WHERE title LIKE ? OR text LIKE ?
       ORDER BY entry_date DESC
       LIMIT ?`,
      [like, like, limit],
    );
    return (result.rows ?? []) as unknown as DiaryEntryRow[];
  }
}

export const diaryRepository = new DiaryRepository();
