/**
 * Local notification bridge for planner reminders.
 * Uses reminderEngine directly (that folder is not modified) and degrades
 * silently when the native module or database is unavailable.
 */

import { cancelReminder, scheduleReminder } from "../../../services/notifications/reminderEngine";
import type { RecurrencePreset, Reminder, Task } from "../mock";

export const notificationKeyFor = (taskId: string, minutesBefore: number): string =>
  `task:${taskId}:reminder:${minutesBefore}`;

const parseDate = (value: string | undefined): number | null => {
  if (!value) return null;
  const parsed = new Date(value).getTime();
  return Number.isFinite(parsed) ? parsed : null;
};

export const computeReminderFireAt = (task: Task, minutesBefore: number): Date => {
  const planned = parseDate(task.plannedStart);
  const due = task.dueDate ? parseDate(`${task.dueDate}T00:00:00`) : null;
  const anchor = planned ?? due ?? Date.now();
  return new Date(anchor - Math.max(0, minutesBefore) * 60_000);
};

export const computeNextRunAt = (task: Task): string =>
  computeReminderFireAt(task, 0).toISOString();

const repeatRuleFor = (recurrence: RecurrencePreset): string | null => {
  switch (recurrence) {
    case "daily":
      return "daily";
    case "weekly":
    case "weekdays":
      return "weekly";
    case "biweekly":
      return "biweekly";
    case "monthly":
      return "monthly";
    default:
      return null;
  }
};

const safeCancel = (key: string): void => {
  try {
    cancelReminder(key);
  } catch {
    // Notification engine unavailable; task data is still persisted locally.
  }
};

/** Reconciles native schedules with the task's current reminder offsets. */
export const syncTaskReminders = (task: Task, previous: Reminder[]): void => {
  try {
    const previousKeys = new Set(
      previous.map((reminder) => notificationKeyFor(task.id, reminder.minutesBefore)),
    );
    const nextKeys = new Set(
      task.reminders.map((reminder) =>
        notificationKeyFor(task.id, reminder.minutesBefore),
      ),
    );

    for (const key of previousKeys) {
      if (!nextKeys.has(key)) safeCancel(key);
    }

    if (task.isCompleted) {
      for (const key of nextKeys) safeCancel(key);
      return;
    }

    for (const reminder of task.reminders) {
      const fireAt = computeReminderFireAt(task, reminder.minutesBefore);
      if (fireAt.getTime() <= Date.now()) continue;

      void scheduleReminder({
        id: notificationKeyFor(task.id, reminder.minutesBefore),
        kind: "task",
        title: task.title,
        body: "Task reminder",
        fireAt,
        repeatRule: repeatRuleFor(task.recurrence),
        payload: {
          taskId: task.id,
          minutesBefore: reminder.minutesBefore,
        },
      }).catch(() => {
        // Permission denied or native engine unavailable: keep local data.
      });
    }
  } catch {
    // Local persistence remains authoritative even if scheduling fails.
  }
};

export const cancelTaskReminders = (task: Task): void => {
  try {
    for (const reminder of task.reminders) {
      safeCancel(notificationKeyFor(task.id, reminder.minutesBefore));
    }
  } catch {
    // Nothing else to do; cancellation is best-effort.
  }
};
