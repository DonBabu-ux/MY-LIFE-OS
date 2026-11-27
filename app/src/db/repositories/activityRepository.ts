import { getDb } from '../client';
import type { ActivityRecordRow } from '../types';

export interface ActivitySummary {
  steps: number;
  distanceKm: number;
  activeMinutes: number;
}

export const activityRepository = {
  findByDate(day: string): ActivityRecordRow | null {
    const result = getDb().executeSync(
      `SELECT * FROM activity_records WHERE bucket_date = ? LIMIT 1`,
      [day],
    );
    return ((result.rows?.[0] ?? null) as unknown as ActivityRecordRow) ?? null;
  },

  summaryForDate(day: string): ActivitySummary {
    const row = this.findByDate(day);
    if (!row) {
      return { steps: 0, distanceKm: 0, activeMinutes: 0 };
    }
    return {
      steps: Number(row.steps ?? 0),
      distanceKm: Math.round((Number(row.distance_m ?? 0) / 1000) * 10) / 10,
      activeMinutes: Math.round(Number(row.active_ms ?? 0) / 60000),
    };
  },
};
