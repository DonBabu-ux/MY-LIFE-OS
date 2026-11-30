import { getDb } from "../client";
import { uuidv4 } from "../../security/uuid";
import type { EventRow } from "../types";

export interface EventUpsert {
  id?: string;
  title: string;
  description?: string | null;
  startAt: string;
  endAt: string;
  allDay?: boolean;
  location?: string | null;
  reminderMinutes?: number;
}

export const eventRepository = {
  all(): EventRow[] {
    const result = getDb().executeSync(
      `SELECT * FROM events WHERE deleted_at IS NULL ORDER BY start_at ASC`,
    );
    return (result.rows ?? []) as unknown as EventRow[];
  },

  between(start: string, end: string): EventRow[] {
    const result = getDb().executeSync(
      `SELECT * FROM events
       WHERE deleted_at IS NULL AND substr(start_at, 1, 10) BETWEEN ? AND ?
       ORDER BY start_at ASC`,
      [start, end],
    );
    return (result.rows ?? []) as unknown as EventRow[];
  },

  save(input: EventUpsert): EventRow {
    const id = input.id ?? uuidv4();
    const now = new Date().toISOString();
    const values = [
      input.title.trim(),
      input.description ?? null,
      input.startAt,
      input.endAt,
      input.allDay ? 1 : 0,
      input.location ?? null,
      Math.max(0, Math.round(input.reminderMinutes ?? 0)),
      now,
    ];
    const existing = input.id ? this.all().find((row) => row.id === id) : null;

    if (existing) {
      getDb().executeSync(
        `UPDATE events SET title=?, description=?, start_at=?, end_at=?, all_day=?, location=?,
           reminder_minutes=?, updated_at=? WHERE id=?`,
        [...values, id],
      );
    } else {
      getDb().executeSync(
        `INSERT INTO events
           (id, title, description, start_at, end_at, all_day, location, reminder_minutes, created_at, updated_at, deleted_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
        [id, ...values, now],
      );
    }
    return this.all().find((row) => row.id === id) as EventRow;
  },

  remove(id: string): void {
    const now = new Date().toISOString();
    getDb().executeSync(`UPDATE events SET deleted_at = ?, updated_at = ? WHERE id = ?`, [now, now, id]);
  },
};
