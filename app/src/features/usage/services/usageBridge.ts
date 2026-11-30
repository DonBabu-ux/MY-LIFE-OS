import { NativeModules, Platform } from "react-native";

export interface UsageRecord {
  packageName: string;
  durationMs: number;
  launches: number;
}

interface UsageNativeModule {
  hasPermission(): Promise<boolean>;
  openUsageAccessSettings(): Promise<boolean>;
  getUsageForDate(startMs: number, endMs: number): Promise<UsageRecord[]>;
}

const native = (Platform.OS === "android" ? NativeModules.UsageStatsModule : null) as
  | UsageNativeModule
  | null;

export const usageBridge = {
  supported: () => native !== null,

  hasPermission: async (): Promise<boolean> =>
    native ? native.hasPermission() : false,

  openSettings: async (): Promise<boolean> => {
    if (!native) return false;
    try {
      return await native.openUsageAccessSettings();
    } catch {
      return false;
    }
  },

  getUsageForDate: async (startMs: number, endMs: number): Promise<UsageRecord[]> => {
    if (!native) return [];
    try {
      return await native.getUsageForDate(startMs, endMs);
    } catch {
      return [];
    }
  },
};
