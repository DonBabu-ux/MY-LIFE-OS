import { Platform } from "react-native";
import * as ReactNativeModule from "react-native";
import { requestNotificationPermission } from "../services/notifications/notifications";
import { biometricAvailable } from "../security/keystore";
import {
  cameraPermission,
  requestCameraPermission,
} from "./camera";
import { contactsPermission, requestContactsPermission } from "./contacts";
import {
  locationPermission,
  requestLocationPermission,
} from "./location";
import { microphonePermission, requestMicrophonePermission } from "./microphone";
import { smsPermission, requestSmsPermission } from "./sms";
import { usageAccessPermission, openUsageAccessSettings } from "./usageAccess";

// PermissionsAndroid does not exist in react-native-web. Keep the native API
// dynamic so the same module compiles for Android and for the web preview.
const PermissionsAndroid = (ReactNativeModule as any).PermissionsAndroid;
import { useSettingsStore, type PermissionSettings } from "../state/settingsStore";

/**
 * Only request device permissions that this native build actually uses.
 *
 * Implemented capabilities: notification delivery, lecture microphone access,
 * camera capture, SMS read access, location tracking, and permission-gated
 * caller-ID lookup. Each request degrades gracefully when the runtime permission
 * is unavailable or denied; local-only capabilities are never reported granted.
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
      const granted = await requestMicrophonePermission();
      store.setPermission("microphone", granted);
      return granted;
    }
    store.setPermission("microphone", false);
    return false;
  }

  if (permission === "camera") {
    if (Platform.OS === "android") {
      const granted = await requestCameraPermission();
      store.setPermission("camera", granted);
      return granted;
    }
    store.setPermission("camera", false);
    return false;
  }

  if (permission === "sms") {
    if (Platform.OS === "android") {
      const granted = await requestSmsPermission();
      store.setPermission("sms", granted);
      return granted;
    }
    store.setPermission("sms", false);
    return false;
  }

  if (permission === "location") {
    if (Platform.OS === "android") {
      const granted = await requestLocationPermission();
      store.setPermission("location", granted);
      return granted;
    }
    store.setPermission("location", false);
    return false;
  }

  if (permission === "callLog" || permission === "contacts") {
    if (Platform.OS === "android") {
      const granted = await (permission === "callLog"
        ? requestCallLogPermission()
        : await requestContactsPermission());
      store.setPermission(permission, granted);
      return granted;
    }
    store.setPermission(permission, false);
    return false;
  }

  if (permission === "usage") {
    if (Platform.OS === "android") {
      await openUsageAccessSettings();
      const granted = await usageAccessPermission();
      store.setPermission("usage", granted);
      return granted;
    }
    store.setPermission("usage", false);
    return false;
  }

  if (permission === "biometrics") {
    // Biometric unlock is a device-capability gate (BiometricPrompt / Keychain
    // access control); there is no plain runtime permission to prompt for.
    const granted = Boolean(await biometricAvailable());
    store.setPermission("biometrics", granted);
    return granted;
  }

  // Local-only capabilities are never reported as granted.
  store.setPermission(permission, false);
  return false;
}

export const checkAndroidPermission = async (
  permission: keyof PermissionSettings,
): Promise<boolean> => {
  if (Platform.OS !== "android") return false;

  // Biometric unlock is a device-capability gate (BiometricPrompt / Keychain
  // access control), not a plain runtime permission, but it is surfaced through
  // the permissions settings surface so the UI stays honest.
  if (permission === "biometrics") {
    return Boolean(await biometricAvailable());
  }

  if (permission === "microphone") {
    return microphonePermission();
  }
  if (permission === "notifications") {
    const { notificationPermission } = await import("./notifications");
    return notificationPermission();
  }
  if (permission === "camera") {
    return cameraPermission();
  }
  if (permission === "sms") {
    return smsPermission();
  }
  if (permission === "location") {
    return locationPermission();
  }
  if (permission === "callLog") {
    return PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.READ_CALL_LOG);
  }
  if (permission === "contacts") {
    return contactsPermission();
  }
  if (permission === "usage") {
    return usageAccessPermission();
  }
  return false;
}

async function requestCallLogPermission(): Promise<boolean> {
  if (Platform.OS !== "android") return false;
  const result = await PermissionsAndroid.request(
    PermissionsAndroid.PERMISSIONS.READ_CALL_LOG,
    {
      title: "Recent call identification",
      message:
        "M.Y.O.S. Caller ID can show your existing call history and identify saved contacts on this device. Nothing is uploaded.",
      buttonNeutral: "Ask later",
      buttonNegative: "Cancel",
      buttonPositive: "Allow",
    },
  );
  return result === PermissionsAndroid.RESULTS.GRANTED;
}
