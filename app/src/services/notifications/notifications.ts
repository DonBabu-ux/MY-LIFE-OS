import { NativeModules, Platform } from "react-native";
import * as ReactNativeModule from "react-native";

// PermissionsAndroid does not exist in react-native-web. Access it dynamically
// so the ordinary web bundle builds while Android keeps the native API.
const PermissionsAndroid = (ReactNativeModule as any).PermissionsAndroid;

export const NOTIFICATION_CHANNELS = {
  tasks: "task_reminders",
  calendar: "calendar_reminders",
  finance: "finance_reminders",
  shopping: "shopping_reminders",
  daily: "daily_summaries",
  habits: "personal_habits",
  important: "important_alerts",
} as const;

export type LocalNotificationInput = {
  id: number;
  title: string;
  body: string;
  channelId: string;
  fireAt: Date;
  repeatRule?: string | null;
};

export type ScheduleResult = {
  scheduled: boolean;
  exact: boolean;
  reason?: string;
};

type NativeNotificationModule = {
  createChannels: () => void;
  schedule: (notification: Record<string, unknown>) => Promise<boolean>;
  cancel: (id: number) => void;
  cancelAll: () => void;
  getPending: () => Promise<string>;
};

const native = NativeModules.MyLifeNotifications as
  | NativeNotificationModule
  | undefined;

export const isNotificationEngineAvailable = (): boolean => Boolean(native);

/** Check-only. Never shows a system prompt. Safe to call during bootstrap. */
export const hasNotificationPermission = async (): Promise<boolean> => {
  if (Platform.OS !== "android") return true;
  if (Number(Platform.Version) < 33) return true;
  return PermissionsAndroid.check(
    PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
  );
};

/** Call only from an explicit user action. */
export const requestNotificationPermission = async (): Promise<boolean> => {
  if (Platform.OS !== "android") return true;
  if (Number(Platform.Version) < 33) return true;
  const result = await PermissionsAndroid.request(
    PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
  );
  return result === PermissionsAndroid.RESULTS.GRANTED;
};

export const initializeNotifications = async (): Promise<void> => {
  if (!native) return;
  native.createChannels();
};

export const scheduleNotification = async (
  input: LocalNotificationInput,
): Promise<ScheduleResult> => {
  if (!native) {
    return {
      scheduled: false,
      exact: false,
      reason: "Native notification module is unavailable in this build.",
    };
  }

  const permitted = await hasNotificationPermission();
  if (!permitted) {
    return {
      scheduled: false,
      exact: false,
      reason: "Notification permission has not been granted.",
    };
  }

  try {
    const exact = await native.schedule({
      id: input.id,
      title: input.title,
      body: input.body,
      channelId: input.channelId,
      fireAt: input.fireAt.getTime(),
      repeatRule: input.repeatRule ?? null,
    });
    return { scheduled: true, exact };
  } catch (error) {
    return {
      scheduled: false,
      exact: false,
      reason: error instanceof Error ? error.message : String(error),
    };
  }
};

export const cancelNotification = (id: number): void => {
  native?.cancel(id);
};

export const cancelAllNotifications = (): void => {
  native?.cancelAll();
};

export const getPendingNotificationJson = async (): Promise<string | null> => {
  if (!native) return null;
  return native.getPending();
};
