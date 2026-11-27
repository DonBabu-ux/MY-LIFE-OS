import { PermissionsAndroid, Platform } from "react-native";

/** Check-only helper used by settings UI. Never triggers a prompt. */
export const notificationPermission = async (): Promise<boolean> => {
  if (Platform.OS !== "android") return true;
  if (Number(Platform.Version) < 33) return true;
  return PermissionsAndroid.check(
    PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
  );
};
