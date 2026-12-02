import { Platform } from "react-native";
import * as ReactNativeModule from "react-native";

// PermissionsAndroid does not exist in react-native-web. Keep the native API
// dynamic so the same module compiles for Android and for the web preview.
const PermissionsAndroid = (ReactNativeModule as any).PermissionsAndroid;

/**
 * Camera capture permission for on-device receipt capture / OCR. The runtime
 * permission is CAMERA; denied access degrades to manual receipt entry.
 */
export const cameraPermission = async (): Promise<boolean> => {
  if (Platform.OS !== "android") return false;
  return PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.CAMERA);
};

/** Requests the camera permission used by the on-device capture flow. */
export const requestCameraPermission = async (): Promise<boolean> => {
  if (Platform.OS !== "android") return false;
  const result = await PermissionsAndroid.request(
    PermissionsAndroid.PERMISSIONS.CAMERA,
    {
      title: "Receipt capture",
      message:
        "MyLifeOS needs the camera to capture receipts on this device. Nothing is uploaded.",
      buttonNeutral: "Ask later",
      buttonNegative: "Cancel",
      buttonPositive: "Allow",
    },
  );
  return result === PermissionsAndroid.RESULTS.GRANTED;
};
