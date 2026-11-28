import { syncDailyBriefing } from "../services/notifications/dailyBriefing";
import { restorePendingReminders } from "../services/notifications/reminderEngine";
import {
  initializeNotifications,
  isNotificationEngineAvailable,
} from "../services/notifications/notifications";

/**
 * Prepares local notification channels and re-registers pending SQLite-backed
 * reminders. Never contacts a server.
 *
 * Notifications are a non-critical startup stage: any failure is reported as a
 * warning and the dashboard still opens. Reminder records in SQLite are never
 * removed when scheduling fails.
 */
export const initNotifications = async (): Promise<string[]> => {
  const warnings: string[] = [];

  if (!isNotificationEngineAvailable()) {
    const message = "Native notification engine unavailable; reminders were not rescheduled.";
    console.warn("[MyLifeOS] notifications:", message);
    warnings.push(message);
    return warnings;
  }

  const stages: Array<[string, () => Promise<unknown>]> = [
    ["channels", initializeNotifications],
    ["reminder restore", restorePendingReminders],
    ["daily briefing", syncDailyBriefing],
  ];

  for (const [name, stage] of stages) {
    try {
      await stage();
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      const message = `${name}: ${detail}`;
      console.warn("[MyLifeOS] notification stage failed -", message);
      warnings.push(message);
    }
  }

  return warnings;
};
