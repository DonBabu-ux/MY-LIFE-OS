import { getDb } from "../client";
import { uuidv4 } from "../../security/uuid";
import type { ActivityRecordRow } from "../types";

export interface ActivitySummary {
  steps: number;
  distance_m: number;
  active_ms: number;
}

export const activityRepository = {
  all(): ActivityRecordRow[] {
    const result = getDb().executeSync(
      `SELECT * FROM activity_records WHERE deleted_at IS NULL ORDER BY bucket_date ASC`,
    );
    return (result.rows ?? []) as unknown as ActivityRecordRow[];
  },

  summaryForDate(day: string): ActivitySummary {
    const result = getDb().executeSync(
      `SELECT * FROM activity_records WHERE bucket_date = ? AND deleted_at IS NULL`,
      [day],
    );
    const row = (result.rows?.[0] ?? null);
    if (!row) return { steps: 0, distance_m: 0, active_ms: 0 };
    return {
      steps: Number(row.steps ?? 0),
      distance_m: Number(row.distance_m ?? 0),
      active_ms: Number(row.active_ms ?? 0),
    };
  },

  save(day: string, steps: number, distance_m: number, active_ms: number): void {
    const id = uuidv4();
    const now = new Date().toISOString();
    getDb().executeSync(
      `INSERT INTO activity_records (id, bucket_date, steps, distance_m, active_ms, created_at, updated_at, deleted_at)
       VALUES (?, ?, ?, ?, ?, ?, NULL, NULL)`,
      [id, day, steps, distance_m, active_ms, now, now],
    );
  },

  upsert(day: string, steps: number, distance_m: number, active_ms: number): void {
    const existing = this.all().find((row) => row.bucket_date === day);
    const now = new Date().toISOString();
    if (existing) {
      getDb().executeSync(
        `UPDATE activity_records SET steps = ?, distance_m = ?, active_ms = ?, updated_at = ? WHERE bucket_date = ?`,
        [steps, distance_m, active_ms, now, day],
      );
    } else {
      getDb().executeSync(
        `INSERT INTO activity_records (id, bucket_date, steps, distance_m, active_ms, created_at, updated_at, deleted_at)
         VALUES (?, ?, ?, ?, ?, ?, NULL, NULL)`,
        [uuidv4(), day, steps, distance_m, active_ms, now, now],
      );
    }
  },

  remove(id: string): void {
    const now = new Date().toISOString();
    getDb().executeSync(
      `UPDATE activity_records SET deleted_at = ?, updated_at = ? WHERE id = ?`,
      [now, now, id],
    );
  },
};