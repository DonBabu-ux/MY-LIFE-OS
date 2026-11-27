/**
 * Feature-local repository for task_recurrence and reminders. No shared
 * repository exists for these tables and db/** is not modified here.
 */

import { getDb } from "../../../db/client";
import type { ReminderRow, TaskRecurrenceRow } from "../../../db/types";
import type { RecurrencePreset } from "../mock";

type SqlRow = Record<string, unknown>;

const asRows = (result: { rows?: unknown[] }): SqlRow[] =>
  Array.isArray(result.rows)
    ? result.rows.filter(
        (row): row is SqlRow => typeof row === "object" && row !== null,
      )
    : [];

const text = (value: unknown, fallback = ""): string =>
  typeof value === "string" ? value : fallback;

export interface StoredReminder {
  id: string;
  task_id?: string | null;
  fire_at: string;
}

export const plannerMetaRepository = {
  listRecurrences(): TaskRecurrenceRow[] {
    return asRows(
      getDb().executeSync(`SELECT task_id, rule, next_run_at FROM task_recurrence`),
    ).map((row) => ({
      task_id: text(row.task_id),
      rule: text(row.rule),
      next_run_at: text(row.next_run_at),
    }));
  },

  replaceRecurrence(
    taskId: string,
    rule: RecurrencePreset | null,
    nextRunAt: string,
  ): void {
    const db = getDb();
    db.executeSync(`DELETE FROM task_recurrence WHERE task_id = ?`, [taskId]);
    if (!rule || rule === "none") return;
    db.executeSync(
      `INSERT INTO task_recurrence (task_id, rule, next_run_at) VALUES (?, ?, ?)`,
      [taskId, rule, nextRunAt],
    );
  },

  removeRecurrence(taskId: string): void {
    getDb().executeSync(`DELETE FROM task_recurrence WHERE task_id = ?`, [taskId]);
  },

  listReminders(): ReminderRow[] {
    return asRows(
      getDb().executeSync(
        `SELECT id, task_id, fire_at, notification_id, fired FROM reminders`,
      ),
    ).map((row) => ({
      id: text(row.id),
      task_id: typeof row.task_id === "string" ? row.task_id : null,
      fire_at: text(row.fire_at),
      notification_id:
        typeof row.notification_id === "number" ? row.notification_id : null,
      fired: Number(row.fired) === 1 ? 1 : 0,
    }));
  },

  replaceReminders(
    taskId: string,
    reminders: Array<{ id: string; fire_at: string }>,
  ): void {
    const db = getDb();
    db.executeSync(`DELETE FROM reminders WHERE task_id = ?`, [taskId]);
    for (const reminder of reminders) {
      db.executeSync(
        `INSERT INTO reminders (id, task_id, fire_at, fired) VALUES (?, ?, ?, 0)`,
        [reminder.id, taskId, reminder.fire_at],
      );
    }
  },

  removeReminders(taskId: string): void {
    getDb().executeSync(`DELETE FROM reminders WHERE task_id = ?`, [taskId]);
  },
};
