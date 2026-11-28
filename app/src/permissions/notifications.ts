import { Platform } from "react-native";
import * as ReactNativeModule from "react-native";

// PermissionsAndroid is Android-only; keep the web bundle buildable.
const PermissionsAndroid = (ReactNativeModule as any).PermissionsAndroid;

/** Check-only helper used by settings UI. Never triggers a prompt. */
export const notificationPermission = async (): Promise<boolean> => {
  if (Platform.OS !== "android") return true;
  if (Number(Platform.Version) < 33) return true;
  return PermissionsAndroid.check(
    PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
  );
};
