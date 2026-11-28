import { Platform } from "react-native";
import { requestNotificationPermission } from "../services/notifications/notifications";
import { useSettingsStore, type PermissionSettings } from "../state/settingsStore";

/**
 * Only request device permissions that this native build actually uses.
 *
 * The installable APK implements local notifications, local storage and
 * biometric unlocking. SMS reading, device contacts, camera capture, audio
 * recording, location tracking and usage access are not implemented; their
 * toggles are local preferences only and must not request dangerous Android
 * permissions.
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

  // No other device permission is requestable in this build. Keep local state
  // honest: an unavailable capability is never reported as granted.
  store.setPermission(permission, false);
  return false;
}

export const checkAndroidPermission = async (
  permission: keyof PermissionSettings,
): Promise<boolean> => {
  if (permission !== "notifications" || Platform.OS !== "android") return false;
  const { notificationPermission } = await import("./notifications");
  return notificationPermission();
};
