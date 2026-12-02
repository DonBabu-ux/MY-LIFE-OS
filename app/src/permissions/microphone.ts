import { Platform } from "react-native";
import * as ReactNativeModule from "react-native";

// PermissionsAndroid does not exist in react-native-web. Keep the native API
// dynamic so the same module compiles for Android and for the web preview.
const PermissionsAndroid = (ReactNativeModule as any).PermissionsAndroid;

/**
 * Lecture microphone capability (RECORD_AUDIO). Android 13+ separates
 * notification-posting from microphone access; below 33 the runtime permission
 * is implicit for the notification-based flow.
 */
export const microphonePermission = async (): Promise<boolean> => {
  if (Platform.OS !== "android") return false;
  if (Number(Platform.Version) < 33) return true;
  return PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO);
};

/** Requests the lecture microphone permission used by the recording service. */
export const requestMicrophonePermission = async (): Promise<boolean> => {
  if (Platform.OS !== "android") return false;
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
  return result === PermissionsAndroid.RESULTS.GRANTED;
};
