import { Platform } from "react-native";
import * as ReactNativeModule from "react-native";

// PermissionsAndroid does not exist in react-native-web. Keep the native API
// dynamic so the same module compiles for Android and for the web preview.
const PermissionsAndroid = (ReactNativeModule as any).PermissionsAndroid;

/**
 * Contacts capability for caller-name matching. Reading requires
 * READ_CONTACTS; matching stays local to this device.
 */
export const contactsPermission = async (): Promise<boolean> => {
  if (Platform.OS !== "android") return false;
  return PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.READ_CONTACTS);
};

/** Requests the contacts read permission used for caller-name matching. */
export const requestContactsPermission = async (): Promise<boolean> => {
  if (Platform.OS !== "android") return false;
  const result = await PermissionsAndroid.request(
    PermissionsAndroid.PERMISSIONS.READ_CONTACTS,
    {
      title: "Caller name matching",
      message:
        "Allow MyLifeOS to match numbers against names already saved on this device. Nothing is uploaded.",
      buttonNeutral: "Ask later",
      buttonNegative: "Cancel",
      buttonPositive: "Allow",
    },
  );
  return result === PermissionsAndroid.RESULTS.GRANTED;
};
