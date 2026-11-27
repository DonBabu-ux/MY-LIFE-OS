import { Linking, PermissionsAndroid, Platform } from "react-native";
import { requestNotificationPermission } from "../services/notifications/notifications";
import { useSettingsStore, type PermissionSettings } from "../state/settingsStore";

const ANDROID_PERMISSIONS: Partial<
  Record<keyof PermissionSettings, keyof typeof PermissionsAndroid.PERMISSIONS>
> = {
  sms: "READ_SMS",
  location: "ACCESS_FINE_LOCATION",
  camera: "CAMERA",
  contacts: "READ_CONTACTS",
};

/**
 * Check → request → persist. Special accesses (usage stats, biometrics) cannot
 * be granted by a runtime dialog; they opt out gracefully here.
 */
export async function requestAppPermission(
  permission: keyof PermissionSettings,
): Promise<boolean> {
  const store = useSettingsStore.getState();

  try {
    if (Platform.OS === "web" && typeof window !== "undefined") {
      switch (permission) {
        case "notifications": {
          if ("Notification" in window) {
            const granted = (await Notification.requestPermission()) === "granted";
            store.setPermission("notifications", granted);
            return granted;
          }
          break;
        }
        case "location": {
          if ("geolocation" in navigator) {
            return new Promise((resolve) => {
              navigator.geolocation.getCurrentPosition(
                () => {
                  store.setPermission("location", true);
                  resolve(true);
                },
                () => {
                  store.setPermission("location", false);
                  resolve(false);
                },
                { timeout: 8000 },
              );
            });
          }
          break;
        }
        case "camera": {
          if (navigator.mediaDevices?.getUserMedia) {
            const stream = await navigator.mediaDevices.getUserMedia({ video: true });
            stream.getTracks().forEach((track) => track.stop());
            store.setPermission("camera", true);
            return true;
          }
          break;
        }
        default:
          break;
      }
      store.setPermission(permission, false);
      return false;
    }

    if (Platform.OS === "android") {
      if (permission === "notifications") {
        const granted = await requestNotificationPermission();
        store.setPermission("notifications", granted);
        return granted;
      }

      const key = ANDROID_PERMISSIONS[permission];
      if (!key) {
        // Usage access and biometric enrollment are system settings, not
        // runtime permissions. Open app settings so the user can opt in.
        try {
          await Linking.openSettings();
        } catch {
          // Settings may be unavailable in restricted builds.
        }
        store.setPermission(permission, false);
        return false;
      }

      const nativePermission = PermissionsAndroid.PERMISSIONS[key];
      const alreadyGranted = await PermissionsAndroid.check(nativePermission);
      const granted =
        alreadyGranted ||
        (await PermissionsAndroid.request(nativePermission)) ===
          PermissionsAndroid.RESULTS.GRANTED;
      store.setPermission(permission, granted);
      return granted;
    }

    store.setPermission(permission, false);
    return false;
  } catch {
    store.setPermission(permission, false);
    return false;
  }
}

export const checkAndroidPermission = async (
  permission: keyof PermissionSettings,
): Promise<boolean> => {
  if (Platform.OS !== "android") return false;
  if (permission === "notifications") {
    const { notificationPermission } = await import("./notifications");
    return notificationPermission();
  }
  const key = ANDROID_PERMISSIONS[permission];
  if (!key) return false;
  return PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS[key]);
};
