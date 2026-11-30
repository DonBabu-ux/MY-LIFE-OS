/**
 * App settings store. Values are mirrored to the local encrypted SQLite
 * settings table so preferences survive restarts. PINs are stored as salted
 * SHA-256 records, never as plaintext.
 */

import { create } from "zustand";
import { settingsRepository } from "../db/repositories/settingsRepository";
import { getDb } from "../db/client";
import { buildLocalBackup } from "../services/backup/localBackup";
import { createPinRecord } from "../security/pin";
import { useDatabaseState } from "./databaseState";

export interface SyncCategorySettings {
  money: boolean;
  vault: boolean;
  plan: boolean;
  usage: boolean;
  activity: boolean;
  contacts: boolean;
}

export interface NotificationPreferences {
  tasks: boolean;
  calendar: boolean;
  finance: boolean;
  shopping: boolean;
  daily: boolean;
  important: boolean;
}

export interface SpamReport {
  id: string;
  number: string;
  category: "scam" | "fraud" | "telemarketing" | "suspicious";
  createdAt: string;
}

export interface PermissionSettings {
  sms: boolean;
  location: boolean;
  camera: boolean;
  microphone: boolean;
  notifications: boolean;
  callLog: boolean;
  contacts: boolean;
  usage: boolean;
  biometrics: boolean;
}

interface SettingsState {
  isOnboarded: boolean;
  pin: string;
  pinSalt: string;
  isBiometricEnabled: boolean;
  autoLockTimeout: "immediate" | "1min" | "5min" | "15min" | "never";
  themeMode: "system" | "dark" | "light";
  reducedMotion: boolean;
  notificationPreferences: NotificationPreferences;
  syncCategories: SyncCategorySettings;
  permissions: PermissionSettings;
  callerIdEnabled: boolean;
  callerIdentityVisible: boolean;
  spamReports: SpamReport[];
  blockedNumbers: string[];
  hasPromptedPermissions: boolean;
  lastBackupTime: string;

  completeOnboarding: (newPin: string) => void;
  setPin: (newPin: string) => void;
  setBiometricEnabled: (enabled: boolean) => void;
  setAutoLockTimeout: (timeout: "immediate" | "1min" | "5min" | "15min" | "never") => void;
  setThemeMode: (mode: "system" | "dark" | "light") => void;
  setReducedMotion: (reduced: boolean) => void;
  setNotificationPreference: (
    key: keyof NotificationPreferences,
    enabled: boolean,
  ) => void;
  toggleSyncCategory: (category: keyof SyncCategorySettings) => void;
  togglePermission: (perm: keyof PermissionSettings) => void;
  setPermission: (perm: keyof PermissionSettings, granted: boolean) => void;
  setCallerIdEnabled: (enabled: boolean) => void;
  setCallerIdentityVisible: (visible: boolean) => void;
  addSpamReport: (number: string, category: SpamReport["category"]) => void;
  removeSpamReport: (id: string) => void;
  toggleBlockedNumber: (number: string) => void;
  setHasPromptedPermissions: (prompted: boolean) => void;
  exportBackupJson: () => string;
  clearAllLocalData: () => void;
  hydrateSettings: () => void;
}

const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  tasks: true,
  calendar: true,
  finance: true,
  shopping: true,
  daily: false,
  important: true,
};

const DEFAULT_SYNC_CATEGORIES: SyncCategorySettings = {
  money: false,
  vault: false,
  plan: false,
  usage: false,
  activity: false,
  contacts: false,
};

const DEFAULT_PERMISSIONS: PermissionSettings = {
  sms: false,
  location: false,
  camera: false,
  microphone: false,
  notifications: false,
  callLog: false,
  contacts: false,
  usage: false,
  biometrics: false,
};

const EMPTY_SPAM_REPORTS: SpamReport[] = [];
const EMPTY_BLOCKED_NUMBERS: string[] = [];

const pendingWrites = new Map<string, unknown>();

const persist = (key: string, value: unknown): void => {
  // Keep the interface responsive while SQLite is still connecting. Changes
  // are queued in memory and written once the real database is available.
  pendingWrites.set(`settings.${key}`, value);
  flushPendingSettingsWrites();
};

/** Writes preferences queued during startup; never invents or changes data. */
export const flushPendingSettingsWrites = (): void => {
  if (useDatabaseState.getState().status !== "CONNECTED") return;
  for (const [key, value] of pendingWrites) {
    try {
      settingsRepository.setJson(key, value);
    } catch {
      // A degraded database must not break a user interaction.
    }
  }
  pendingWrites.clear();
};

export const useSettingsStore = create<SettingsState>((set, get) => ({
  isOnboarded: false,
  pin: "",
  pinSalt: "",
  isBiometricEnabled: false,
  autoLockTimeout: "5min",
  themeMode: "dark",
  reducedMotion: false,
  notificationPreferences: DEFAULT_NOTIFICATION_PREFERENCES,
  syncCategories: DEFAULT_SYNC_CATEGORIES,
  permissions: DEFAULT_PERMISSIONS,
  callerIdEnabled: false,
  callerIdentityVisible: false,
  spamReports: EMPTY_SPAM_REPORTS,
  blockedNumbers: EMPTY_BLOCKED_NUMBERS,
  hasPromptedPermissions: false,
  lastBackupTime: "Never",

  hydrateSettings: () => {
    const boolean = (key: string, fallback: boolean): boolean =>
      settingsRepository.getJson(`settings.${key}`, fallback);
    set({
      isOnboarded: boolean("isOnboarded", false),
      pin: settingsRepository.getJson("settings.pinHash", ""),
      pinSalt: settingsRepository.getJson("settings.pinSalt", ""),
      isBiometricEnabled: boolean("isBiometricEnabled", false),
      autoLockTimeout: settingsRepository.getJson(
        "settings.autoLockTimeout",
        "5min",
      ) as SettingsState["autoLockTimeout"],
      themeMode: settingsRepository.getJson(
        "settings.themeMode",
        "dark",
      ) as SettingsState["themeMode"],
      reducedMotion: boolean("reducedMotion", false),
      notificationPreferences: settingsRepository.getJson(
        "settings.notificationPreferences",
        DEFAULT_NOTIFICATION_PREFERENCES,
      ),
      syncCategories: settingsRepository.getJson(
        "settings.syncCategories",
        DEFAULT_SYNC_CATEGORIES,
      ),
      permissions: settingsRepository.getJson("settings.permissions", DEFAULT_PERMISSIONS),
      callerIdEnabled: boolean("callerIdEnabled", false),
      callerIdentityVisible: boolean("callerIdentityVisible", false),
      spamReports: settingsRepository.getJson("settings.spamReports", EMPTY_SPAM_REPORTS),
      blockedNumbers: settingsRepository.getJson("settings.blockedNumbers", EMPTY_BLOCKED_NUMBERS),
      hasPromptedPermissions: boolean("hasPromptedPermissions", false),
      lastBackupTime: settingsRepository.getJson("settings.lastBackupTime", "Never"),
    });
  },

  completeOnboarding: (newPin) => {
    const record = createPinRecord(newPin);
    set({ isOnboarded: true, pin: record.hash, pinSalt: record.salt });
    persist("isOnboarded", true);
    persist("pinHash", record.hash);
    persist("pinSalt", record.salt);
  },

  setPin: (newPin) => {
    const record = createPinRecord(newPin);
    set({ pin: record.hash, pinSalt: record.salt });
    persist("pinHash", record.hash);
    persist("pinSalt", record.salt);
  },

  setBiometricEnabled: (enabled) => {
    set({ isBiometricEnabled: enabled });
    persist("isBiometricEnabled", enabled);
  },

  setAutoLockTimeout: (timeout) => {
    set({ autoLockTimeout: timeout });
    persist("autoLockTimeout", timeout);
  },

  setThemeMode: (mode) => {
    set({ themeMode: mode });
    persist("themeMode", mode);
  },

  setReducedMotion: (reduced) => {
    set({ reducedMotion: reduced });
    persist("reducedMotion", reduced);
  },

  setNotificationPreference: (key, enabled) => {
    const next = { ...get().notificationPreferences, [key]: enabled };
    set({ notificationPreferences: next });
    persist("notificationPreferences", next);
  },

  toggleSyncCategory: (category) => {
    const next = {
      ...get().syncCategories,
      [category]: !get().syncCategories[category],
    };
    set({ syncCategories: next });
    persist("syncCategories", next);
  },

  togglePermission: (perm) => {
    const next = { ...get().permissions, [perm]: !get().permissions[perm] };
    set({ permissions: next });
    persist("permissions", next);
  },

  setPermission: (perm, granted) => {
    const next = { ...get().permissions, [perm]: granted };
    set({ permissions: next });
    persist("permissions", next);
  },

  setCallerIdEnabled: (enabled) => {
    set({ callerIdEnabled: enabled });
    persist("callerIdEnabled", enabled);
  },

  setCallerIdentityVisible: (visible) => {
    set({ callerIdentityVisible: visible });
    persist("callerIdentityVisible", visible);
  },

  addSpamReport: (number, category) => {
    const report: SpamReport = {
      id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
      number,
      category,
      createdAt: new Date().toISOString(),
    };
    const next = [report, ...get().spamReports];
    set({ spamReports: next });
    persist("spamReports", next);
  },

  removeSpamReport: (id) => {
    const next = get().spamReports.filter((report) => report.id !== id);
    set({ spamReports: next });
    persist("spamReports", next);
  },

  toggleBlockedNumber: (number) => {
    const current = get().blockedNumbers;
    const next = current.includes(number)
      ? current.filter((value) => value !== number)
      : [...current, number];
    set({ blockedNumbers: next });
    persist("blockedNumbers", next);
  },

  setHasPromptedPermissions: (prompted) => {
    set({ hasPromptedPermissions: prompted });
    persist("hasPromptedPermissions", prompted);
  },

  exportBackupJson: () => {
    const backup = buildLocalBackup();
    set({ lastBackupTime: backup.exportedAt });
    persist("lastBackupTime", backup.exportedAt);
    return JSON.stringify(backup, null, 2);
  },

  clearAllLocalData: () => {
    if (useDatabaseState.getState().status !== "CONNECTED") return;
    const db = getDb();

    const tables = [
      "sync_records",
      "sync_conflicts",
      "receipt_items",
      "receipts",
      "transactions",
      "note_tags",
      "notes_fts",
      "notes",
      "diary_entries",
      "task_recurrence",
      "reminders",
      "tasks",
      "shopping_items",
      "price_history",
      "shopping_lists",
      "app_usage",
      "activity_records",
      "contact_snapshots",
      "savings_contributions",
      "subscriptions",
      "notification_schedules",
      "goals",
      "emergency_items",
      "categories",
      "budgets",
      "budget_history",
      "investments",
      "investment_history",
      "recurring_income",
      "events",
      "standalone_reminders",
    ];
    for (const table of tables) {
      try {
        db.executeSync(`DELETE FROM ${table}`);
      } catch {
        // A table may not exist on older schema versions; keep resetting the rest.
      }
    }

    set({
      isOnboarded: false,
      pin: "",
      pinSalt: "",
      isBiometricEnabled: false,
      notificationPreferences: DEFAULT_NOTIFICATION_PREFERENCES,
      syncCategories: DEFAULT_SYNC_CATEGORIES,
      permissions: DEFAULT_PERMISSIONS,
      callerIdEnabled: false,
      callerIdentityVisible: false,
      spamReports: EMPTY_SPAM_REPORTS,
      blockedNumbers: EMPTY_BLOCKED_NUMBERS,
      lastBackupTime: "Never",
    });
    persist("isOnboarded", false);
    persist("isBiometricEnabled", false);
    persist("pinHash", "");
    persist("pinSalt", "");
    persist("notificationPreferences", DEFAULT_NOTIFICATION_PREFERENCES);
    persist("syncCategories", DEFAULT_SYNC_CATEGORIES);
    persist("permissions", DEFAULT_PERMISSIONS);
    persist("callerIdEnabled", false);
    persist("callerIdentityVisible", false);
    persist("spamReports", EMPTY_SPAM_REPORTS);
    persist("blockedNumbers", EMPTY_BLOCKED_NUMBERS);
    persist("lastBackupTime", "Never");
  },
}));

export const hydrateSettings = (): void => useSettingsStore.getState().hydrateSettings();
