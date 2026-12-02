import { Platform } from "react-native";
import * as ReactNativeModule from "react-native";

// PermissionsAndroid does not exist in react-native-web. Keep the native API
// dynamic so the same module compiles for Android and for the web preview.
const PermissionsAndroid = (ReactNativeModule as any).PermissionsAndroid;

/**
 * Location capability for activity route tracking. Android 12+ requires runtime
 * grant of while-in-use location; the app keeps this as a local preference and
 * degrades to "no tracking" when denied.
 */
export const locationPermission = async (): Promise<boolean> => {
  if (Platform.OS !== "android") return false;
  const fine = await PermissionsAndroid.check(
    PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
  );
  if (fine) return true;
  const coarse = await PermissionsAndroid.check(
    PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION,
  );
  return coarse;
};

/** Requests while-in-use location permission for activity tracking. */
export const requestLocationPermission = async (): Promise<boolean> => {
  if (Platform.OS !== "android") return false;
  const result = await PermissionsAndroid.request(
    PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
    {
      title: "Activity tracking",
      message:
        "MyLifeOS can use while-in-use location to map activity routes on this device. Nothing is uploaded.",
      buttonNeutral: "Ask later",
      buttonNegative: "Cancel",
      buttonPositive: "Allow",
    },
  );
  return result === PermissionsAndroid.RESULTS.GRANTED;
};
