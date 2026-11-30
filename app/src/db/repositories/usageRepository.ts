import { getDb } from '../client';
import { uuidv4 } from '../../security/uuid';
import type { AppUsageRow } from '../types';

export interface UsageSummary {
  screenTimeMinutes: number;
  topApp: { packageName: string; durationMinutes: number } | null;
}

export const usageRepository = {
  findByDate(day: string): AppUsageRow[] {
    const result = getDb().executeSync(
      `SELECT * FROM app_usage WHERE bucket_date = ? ORDER BY duration_ms DESC`,
      [day],
    );
    return (result.rows ?? []) as unknown as AppUsageRow[];
  },

  /** Replaces one day's usage snapshot atomically enough for offline display. */
  replaceForDate(
    day: string,
    rows: Array<{ packageName: string; durationMs: number; launches: number }>,
  ): void {
    const db = getDb();
    db.executeSync(`DELETE FROM app_usage WHERE bucket_date = ?`, [day]);
    for (const row of rows) {
      db.executeSync(
        `INSERT INTO app_usage (id, package_name, bucket_date, duration_ms, launches, category)
         VALUES (?, ?, ?, ?, ?, NULL)`,
        [uuidv4(), row.packageName, day, Math.max(0, Math.round(row.durationMs)), Math.max(0, Math.round(row.launches))],
      );
    }
  },

  summaryForDate(day: string): UsageSummary {
    const rows = this.findByDate(day);
    const totalMs = rows.reduce((sum, row) => sum + Number(row.duration_ms ?? 0), 0);
    const top = rows[0];
    return {
      screenTimeMinutes: Math.round(totalMs / 60000),
      topApp: top
        ? {
            packageName: top.package_name,
            durationMinutes: Math.round(Number(top.duration_ms ?? 0) / 60000),
          }
        : null,
    };
  },
};
