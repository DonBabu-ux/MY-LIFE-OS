import { getDb } from '../client';
import { BaseRepository } from './BaseRepository';
import type { NotificationScheduleRow } from '../types';

export class NotificationScheduleRepository extends BaseRepository<NotificationScheduleRow> {
  constructor() {
    super('notification_schedules', { softDelete: false });
  }

  findEnabled(): NotificationScheduleRow[] {
    const result = getDb().executeSync(
      `SELECT * FROM notification_schedules
       WHERE enabled = 1
       ORDER BY fire_at ASC`,
    );
    return (result.rows ?? []) as unknown as NotificationScheduleRow[];
  }

  findByKind(kind: string): NotificationScheduleRow[] {
    const result = getDb().executeSync(
      `SELECT * FROM notification_schedules WHERE kind = ? AND enabled = 1`,
      [kind],
    );
    return (result.rows ?? []) as unknown as NotificationScheduleRow[];
  }
}

export const notificationScheduleRepository = new NotificationScheduleRepository();
