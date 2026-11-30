import { createReminderSchema } from "@shared/validators";
import {
  cancelNotification,
  NOTIFICATION_CHANNELS,
  scheduleNotification,
} from "../../../services/notifications/notifications";
import { reminderRepository } from "../../../db/repositories/reminderRepository";
import { useSettingsStore } from "../../../state/settingsStore";

const nextNotificationId = (): number =>
  Math.floor(Math.random() * 2_000_000_000) + 1;

export const reminderService = {
  async save(input: unknown): Promise<{ scheduled: boolean; reason?: string }> {
    const data = createReminderSchema.parse(input);
    if (!useSettingsStore.getState().notificationPreferences.important) {
      reminderRepository.save({ ...data, enabled: false });
      return { scheduled: false, reason: "Important alerts are disabled in Settings." };
    }
    const notificationId = nextNotificationId();
    const result = await scheduleNotification({
      id: notificationId,
      title: data.title,
      body: data.note ?? "M.Y.O.S. reminder",
      channelId: NOTIFICATION_CHANNELS.important,
      fireAt: new Date(data.fireAt),
      repeatRule: data.repeatRule === "none" ? null : data.repeatRule,
    });

    reminderRepository.save({
      title: data.title,
      note: data.note,
      fireAt: data.fireAt,
      repeatRule: data.repeatRule,
      enabled: data.enabled && result.scheduled,
      notificationId: result.scheduled ? notificationId : null,
    });

    return { scheduled: result.scheduled, reason: result.reason };
  },

  remove(id: string): void {
    const row = reminderRepository.all().find((reminder) => reminder.id === id);
    if (row?.notification_id) cancelNotification(row.notification_id);
    reminderRepository.remove(id);
  },

  toggle(id: string, enabled: boolean): void {
    const row = reminderRepository.all().find((reminder) => reminder.id === id);
    if (!row) return;
    if (enabled && !useSettingsStore.getState().notificationPreferences.important) return;
    if (row.notification_id) {
      if (enabled) {
        void scheduleNotification({
          id: row.notification_id,
          title: row.title,
          body: row.note ?? "M.Y.O.S. reminder",
          channelId: NOTIFICATION_CHANNELS.important,
          fireAt: new Date(row.fire_at),
          repeatRule: row.repeat_rule === "none" ? null : row.repeat_rule,
        });
      } else {
        cancelNotification(row.notification_id);
      }
    }
    reminderRepository.save({
      id,
      title: row.title,
      note: row.note,
      fireAt: row.fire_at,
      repeatRule: row.repeat_rule,
      enabled,
      notificationId: row.notification_id,
    });
  },
};
