import { getDb } from "../client";
import { uuidv4 } from "../../security/uuid";
import type { StandaloneReminderRow } from "../types";

export interface ReminderUpsert {
  id?: string;
  title: string;
  note?: string | null;
  fireAt: string;
  repeatRule?: StandaloneReminderRow["repeat_rule"];
  enabled?: boolean;
  notificationId?: number | null;
}

export const reminderRepository = {
  all(): StandaloneReminderRow[] {
    const result = getDb().executeSync(
      `SELECT * FROM standalone_reminders WHERE deleted_at IS NULL ORDER BY fire_at ASC`,
    );
    return ((result.rows ?? []) as unknown as StandaloneReminderRow[]).map((row) => ({
      ...row,
      enabled: Number(row.enabled ?? 0),
      fired: Number(row.fired ?? 0),
    }));
  },

  save(input: ReminderUpsert): StandaloneReminderRow {
    const id = input.id ?? uuidv4();
    const now = new Date().toISOString();
    const existing = input.id ? this.all().find((row) => row.id === id) : null;
    const values = [
      input.title.trim(),
      input.note ?? null,
      input.fireAt,
      input.repeatRule ?? "none",
      input.enabled === false ? 0 : 1,
      input.notificationId ?? existing?.notification_id ?? null,
      now,
    ];
    if (existing) {
      getDb().executeSync(
        `UPDATE standalone_reminders SET title=?, note=?, fire_at=?, repeat_rule=?, enabled=?,
           notification_id=?, updated_at=? WHERE id=?`,
        [...values, id],
      );
    } else {
      getDb().executeSync(
        `INSERT INTO standalone_reminders
           (id, title, note, fire_at, repeat_rule, enabled, notification_id, fired, created_at, updated_at, deleted_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?, NULL)`,
        [id, ...values, now, now],
      );
    }
    return this.all().find((row) => row.id === id) as StandaloneReminderRow;
  },

  remove(id: string): void {
    const now = new Date().toISOString();
    getDb().executeSync(
      `UPDATE standalone_reminders SET deleted_at = ?, updated_at = ? WHERE id = ?`,
      [now, now, id],
    );
  },
};
