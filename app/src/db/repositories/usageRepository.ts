import { getDb } from '../client';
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
