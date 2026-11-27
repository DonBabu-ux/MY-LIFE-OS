import { notificationScheduleRepository } from "../../db/repositories/notificationScheduleRepository";
import type { NotificationScheduleRow } from "../../db/types";
import { stableNotificationId } from "./alarms";
import {
  NOTIFICATION_CHANNELS,
  cancelNotification,
  scheduleNotification,
  type ScheduleResult,
} from "./notifications";

export interface CreateReminderInput {
  id: string;
  kind: string;
  title: string;
  body: string;
  channelId?: string;
  fireAt: Date;
  repeatRule?: string | null;
  payload?: Record<string, unknown>;
}

export interface ReminderScheduleResult extends ScheduleResult {
  notificationId: number;
}

export const scheduleReminder = async (
  input: CreateReminderInput,
): Promise<ReminderScheduleResult> => {
  const notificationId = stableNotificationId(input.id);
  const channelId = input.channelId ?? NOTIFICATION_CHANNELS.tasks;
  const now = new Date().toISOString();
  const result = await scheduleNotification({
    id: notificationId,
    title: input.title,
    body: input.body,
    channelId,
    fireAt: input.fireAt,
    repeatRule: input.repeatRule ?? null,
  });

  const row: Omit<NotificationScheduleRow, "id"> & { id: string } = {
    id: input.id,
    kind: input.kind,
    title: input.title,
    body: input.body,
    channel_id: channelId,
    fire_at: input.fireAt.toISOString(),
    repeat_rule: input.repeatRule ?? null,
    notification_id: notificationId,
    payload_json: input.payload ? JSON.stringify(input.payload) : null,
    enabled: result.scheduled ? 1 : 0,
    created_at: now,
    updated_at: now,
  };

  const existing = notificationScheduleRepository.findById(input.id);
  if (existing) {
    notificationScheduleRepository.update(input.id, row);
  } else {
    notificationScheduleRepository.create(row);
  }

  return { ...result, notificationId };
};

export const cancelReminder = (id: string): void => {
  const row = notificationScheduleRepository.findById(id);
  if (row) {
    cancelNotification(Number(row.notification_id));
    notificationScheduleRepository.update(id, { enabled: 0, updated_at: new Date().toISOString() });
  } else {
    cancelNotification(stableNotificationId(id));
  }
};

/**
 * Re-registers pending schedules after app restart, device reboot, time-zone
 * change or APK replacement. Native SharedPreferences survives reboot; this
 * method keeps SQLite as the authoritative source.
 */
export const restorePendingReminders = async (): Promise<number> => {
  const pending = notificationScheduleRepository.findEnabled();
  let restored = 0;
  for (const row of pending) {
    const result = await scheduleNotification({
      id: Number(row.notification_id),
      title: row.title,
      body: row.body,
      channelId: row.channel_id,
      fireAt: new Date(row.fire_at),
      repeatRule: row.repeat_rule ?? null,
    });
    if (result.scheduled) restored += 1;
  }
  return restored;
};
