import { Platform } from "react-native";
import * as ReactNativeModule from "react-native";
import { requestNotificationPermission } from "../services/notifications/notifications";

// PermissionsAndroid does not exist in react-native-web. Keep the native API
// dynamic so the same module compiles for Android and for the web preview.
const PermissionsAndroid = (ReactNativeModule as any).PermissionsAndroid;
import { useSettingsStore, type PermissionSettings } from "../state/settingsStore";

/**
 * Only request device permissions that this native build actually uses.
 *
 * Notification delivery, lecture microphone access, and permission-gated
 * caller-ID lookup are implemented. SMS, camera capture, location tracking and
 * usage access remain local preferences only.
 */
export async function requestAppPermission(
  permission: keyof PermissionSettings,
): Promise<boolean> {
  const store = useSettingsStore.getState();

  if (permission === "notifications") {
    if (Platform.OS === "android") {
      const granted = await requestNotificationPermission();
      store.setPermission("notifications", granted);
      return granted;
    }
    store.setPermission("notifications", false);
    return false;
  }

  if (permission === "microphone") {
    if (Platform.OS === "android") {
      const result = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
        {
          title: "Lecture recording",
          message: "MyLifeOS needs the microphone to record lectures on your device.",
          buttonNeutral: "Ask later",
          buttonNegative: "Cancel",
          buttonPositive: "Allow",
        },
      );
      const granted = result === PermissionsAndroid.RESULTS.GRANTED;
      store.setPermission("microphone", granted);
      return granted;
    }
    store.setPermission("microphone", false);
    return false;
  }

  if (permission === "callLog" || permission === "contacts") {
    if (Platform.OS === "android") {
      const androidPermission =
        permission === "callLog"
          ? PermissionsAndroid.PERMISSIONS.READ_CALL_LOG
          : PermissionsAndroid.PERMISSIONS.READ_CONTACTS;
      const result = await PermissionsAndroid.request(androidPermission, {
        title: permission === "callLog" ? "Recent call identification" : "Contact names",
        message:
          permission === "callLog"
            ? "M.Y.O.S. Caller ID can show your existing call history and identify saved contacts on this device. Nothing is uploaded."
            : "Allow M.Y.O.S. to match numbers against names already saved on this device. Nothing is uploaded.",
        buttonNeutral: "Ask later",
        buttonNegative: "Cancel",
        buttonPositive: "Allow",
      });
      const granted = result === PermissionsAndroid.RESULTS.GRANTED;
      store.setPermission(permission, granted);
      return granted;
    }
    store.setPermission(permission, false);
    return false;
  }

  if (permission === "usage") {
    if (Platform.OS === "android" && (ReactNativeModule as any).NativeModules?.UsageStatsModule) {
      try {
        await (ReactNativeModule as any).NativeModules.UsageStatsModule.openUsageAccessSettings();
      } catch {
        // The settings screen may be unavailable; keep the permission honest.
      }
    }
    store.setPermission("usage", false);
    return false;
  }

  // Keep local state honest: an unavailable capability is never reported as granted.
  store.setPermission(permission, false);
  return false;
}

export const checkAndroidPermission = async (
  permission: keyof PermissionSettings,
): Promise<boolean> => {
  if (Platform.OS !== "android") return false;
  if (permission === "microphone") {
    return PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO);
  }
  if (permission === "notifications") {
    const { notificationPermission } = await import("./notifications");
    return notificationPermission();
  }
  if (permission === "callLog") {
    return PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.READ_CALL_LOG);
  }
  if (permission === "contacts") {
    return PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.READ_CONTACTS);
  }
  if (permission === "usage") {
    const module = (ReactNativeModule as any).NativeModules?.UsageStatsModule;
    return module ? Boolean(await module.hasPermission()) : false;
  }
  return false;
};
