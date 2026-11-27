import { syncDailyBriefing } from '../services/notifications/dailyBriefing';
import { restorePendingReminders } from '../services/notifications/reminderEngine';
import {
  initializeNotifications,
  isNotificationEngineAvailable,
} from '../services/notifications/notifications';

/**
 * Prepares local notification channels and re-registers pending SQLite-backed
 * reminders. Never contacts a server.
 */
export const initNotifications = async (): Promise<void> => {
  if (!isNotificationEngineAvailable()) return;
  await initializeNotifications();
  await restorePendingReminders();
  await syncDailyBriefing();
};
