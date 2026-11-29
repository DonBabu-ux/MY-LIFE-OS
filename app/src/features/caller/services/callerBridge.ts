import { NativeModules, Platform } from "react-native";

export interface RecentCallRecord {
  id: string;
  number: string;
  timestamp: number;
  durationSeconds: number;
  direction: "incoming" | "outgoing" | "missed" | "unknown";
  contactName?: string;
}

export interface ContactMatch {
  id: string;
  name: string;
}

interface CallerNativeModule {
  hasCallLogPermission(): Promise<boolean>;
  hasContactsPermission(): Promise<boolean>;
  getRecentCalls(limit: number): Promise<RecentCallRecord[]>;
  lookupContact(number: string): Promise<ContactMatch | null>;
  formatTimestamp(timestamp: number): Promise<string>;
}

const native = (Platform.OS === "android" ? NativeModules.CallerModule : null) as
  | CallerNativeModule
  | null;

export const callerBridge = {
  supported: () => native !== null,

  hasCallLogPermission: async (): Promise<boolean> =>
    native ? native.hasCallLogPermission() : false,

  hasContactsPermission: async (): Promise<boolean> =>
    native ? native.hasContactsPermission() : false,

  getRecentCalls: async (limit = 50): Promise<RecentCallRecord[]> => {
    if (!native) return [];
    try {
      return await native.getRecentCalls(limit);
    } catch {
      return [];
    }
  },

  lookupContact: async (number: string): Promise<ContactMatch | null> => {
    if (!native) return null;
    try {
      return await native.lookupContact(number);
    } catch {
      return null;
    }
  },

  formatTimestamp: async (timestamp: number): Promise<string> => {
    if (!native) return new Date(timestamp).toLocaleString();
    try {
      return await native.formatTimestamp(timestamp);
    } catch {
      return new Date(timestamp).toLocaleString();
    }
  },
};
