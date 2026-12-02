import * as ReactNativeModule from "react-native";

/**
 * Usage-access (screen time) capability. Android exposes usage access as a
 * special app setting rather than a plain runtime permission, so the check is
 * delegated to the native UsageStatsModule and the prompt opens system settings.
 */
export const usageAccessPermission = async (): Promise<boolean> => {
  const module = (ReactNativeModule as any).NativeModules?.UsageStatsModule;
  return module ? Boolean(await module.hasPermission()) : false;
};

/** Opens the Android usage-access settings screen; resolves false when unavailable. */
export const openUsageAccessSettings = async (): Promise<boolean> => {
  const module = (ReactNativeModule as any).NativeModules?.UsageStatsModule;
  if (!module) return false;
  try {
    await module.openUsageAccessSettings();
    return true;
  } catch {
    // The settings screen may be unavailable; keep the capability honest.
    return false;
  }
};
