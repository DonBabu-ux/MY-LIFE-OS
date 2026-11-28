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
 * Notification delivery and lecture microphone access are implemented. SMS,
 * device contacts, camera capture, location tracking and usage access remain
 * local preferences only and never request dangerous Android permissions.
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
  return false;
};
