import { Platform } from "react-native";
import * as ReactNativeModule from "react-native";

// PermissionsAndroid does not exist in react-native-web. Keep the native API
// dynamic so the same module compiles for Android and for the web preview.
const PermissionsAndroid = (ReactNativeModule as any).PermissionsAndroid;

/**
 * SMS capability for on-device inbox/caller context. Reading requires
 * READ_SMS; sending would additionally require SEND_SMS. Both stay local-only.
 */
export const smsPermission = async (): Promise<boolean> => {
  if (Platform.OS !== "android") return false;
  return PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.READ_SMS);
};

/** Requests the SMS read permission used for on-device inbox context. */
export const requestSmsPermission = async (): Promise<boolean> => {
  if (Platform.OS !== "android") return false;
  const result = await PermissionsAndroid.request(
    PermissionsAndroid.PERMISSIONS.READ_SMS,
    {
      title: "SMS inbox context",
      message:
        "MyLifeOS can read your SMS inbox on this device to build local context. Nothing is uploaded.",
      buttonNeutral: "Ask later",
      buttonNegative: "Cancel",
      buttonPositive: "Allow",
    },
  );
  return result === PermissionsAndroid.RESULTS.GRANTED;
};
