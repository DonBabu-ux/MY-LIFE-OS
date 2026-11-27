import { activityRepository } from "../../db/repositories/activityRepository";
import { settingsRepository } from "../../db/repositories/settingsRepository";
import { shoppingRepository } from "../../db/repositories/shoppingRepository";
import { taskRepository } from "../../db/repositories/taskRepository";
import { transactionRepository } from "../../db/repositories/transactionRepository";
import { NOTIFICATION_CHANNELS } from "./notifications";
import { cancelReminder, scheduleReminder } from "./reminderEngine";

const BRIEFING_ID = "daily-briefing";

const dayKey = (date: Date): string => {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  return `${year}-${month}-${day}`;
};

export const nextBriefingTime = (from: Date = new Date()): Date => {
  const next = new Date(from.getFullYear(), from.getMonth(), from.getDate(), 8, 0, 0, 0);
  if (next.getTime() <= from.getTime()) {
    next.setDate(next.getDate() + 1);
  }
  return next;
};

/**
 * Builds a local daily briefing from SQLite records only, then registers it
 * as a repeating local notification. Can be disabled by the user.
 */
export const syncDailyBriefing = async (): Promise<boolean> => {
  const enabled = settingsRepository.get("dailyBriefingEnabled", "false") === "true";
  if (!enabled) {
    cancelReminder(BRIEFING_ID);
    return false;
  }

  const today = dayKey(new Date());
  const money = transactionRepository.daySummary(today);
  const tasks = taskRepository.countForDay(today);
  const overdue = taskRepository.findOverdue(new Date().toISOString()).length;
  const shopping = shoppingRepository.summary();
  const activity = activityRepository.summaryForDate(today);
  const currency = settingsRepository.get("currency", "KES") ?? "KES";

  const body = [
    `${currency} ${(money.spentMinor / 100).toLocaleString()} spent today`,
    `${tasks.completed}/${tasks.total} tasks done`,
    overdue > 0 ? `${overdue} overdue` : "Nothing overdue",
    `${shopping.openItemCount} shopping items open`,
    `${activity.steps.toLocaleString()} steps recorded`,
  ].join(" · ");

  const result = await scheduleReminder({
    id: BRIEFING_ID,
    kind: "daily",
    title: "Your daily briefing",
    body,
    channelId: NOTIFICATION_CHANNELS.daily,
    fireAt: nextBriefingTime(),
    repeatRule: "daily",
    payload: { day: today },
  });

  return result.scheduled;
};

export const setDailyBriefingEnabled = async (enabled: boolean): Promise<void> => {
  settingsRepository.set("dailyBriefingEnabled", enabled ? "true" : "false");
  await syncDailyBriefing();
};
