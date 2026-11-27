/**
 * Local-only usage data access.
 *
 * Reads real app_usage rows through the shared repository and persists the
 * category override back to the same table. Focus rules have no dedicated
 * table, so they are stored as JSON under a namespaced settings key.
 */

import { getDb } from "../../../db/client";
import { settingsRepository } from "../../../db/repositories/settingsRepository";
import { usageRepository } from "../../../db/repositories/usageRepository";
import type { AppUsageRow } from "../../../db/types";
import {
  APP_CATEGORIES,
  APP_CATEGORY_KEYS,
  type AppCategory,
  type AppUsageItem,
  type FocusRule,
} from "../mock";

const FOCUS_RULES_KEY = "focusRules";
const USAGE_WINDOW_DAYS = 7;
const HOURS_PER_DAY = 24;
const FOCUS_ACTIONS = new Set(["block", "warn", "grayscale"]);
const WEEKDAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export interface UsageHydratedData {
  apps: AppUsageItem[];
  focusRules: FocusRule[];
  pickupsToday: number;
  notificationsToday: number;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const asNonNegativeNumber = (value: unknown): number | null => {
  const parsed = typeof value === "number" ? value : typeof value === "string" ? Number(value) : Number.NaN;
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  return parsed;
};

const formatDayKey = (date: Date): string => {
  const year = date.getFullYear().toString().padStart(4, "0");
  const month = (date.getMonth() + 1).toString().padStart(2, "0");
  const day = date.getDate().toString().padStart(2, "0");
  return `${year}-${month}-${day}`;
};

/** Converts a stored date (day key or ISO timestamp) into a local calendar day key. */
export const toLocalDayKey = (value: string | Date): string => {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? "" : formatDayKey(value);
  }

  const trimmed = value.trim();
  if (!trimmed) return "";

  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (dateOnly) {
    const year = Number(dateOnly[1]);
    const month = Number(dateOnly[2]);
    const day = Number(dateOnly[3]);
    const candidate = new Date(year, month - 1, day);
    if (
      candidate.getFullYear() !== year ||
      candidate.getMonth() !== month - 1 ||
      candidate.getDate() !== day
    ) {
      return "";
    }
    return formatDayKey(candidate);
  }

  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? "" : formatDayKey(parsed);
};

const dayKeysEndingToday = (count: number, now: Date): string[] => {
  const base = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const keys: string[] = [];
  for (let offset = count - 1; offset >= 0; offset -= 1) {
    const date = new Date(base);
    date.setDate(base.getDate() - offset);
    keys.push(formatDayKey(date));
  }
  return keys;
};

const parseLocalDay = (dayKey: string): Date | null => {
  const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dayKey);
  if (!parts) return null;
  const year = Number(parts[1]);
  const month = Number(parts[2]);
  const day = Number(parts[3]);
  const parsed = new Date(year, month - 1, day);
  return formatDayKey(parsed) === dayKey ? parsed : null;
};

/** Weekday labels for the exact local-day window used during hydration. */
export const getUsageWeekLabels = (now: Date = new Date()): string[] =>
  dayKeysEndingToday(USAGE_WINDOW_DAYS, now).map((key) => {
    const date = parseLocalDay(key);
    return date ? (WEEKDAY_LABELS[date.getDay()] ?? "") : "";
  });

const toAppCategory = (value: unknown): AppCategory => {
  if (typeof value === "string" && (APP_CATEGORY_KEYS as readonly string[]).includes(value)) {
    return value as AppCategory;
  }
  return "other";
};

const deriveAppName = (packageName: string): string => {
  const parts = packageName.split(".").filter(Boolean);
  const ignoredParts = new Set(["com", "org", "net", "io", "app", "android", "google"]);
  const candidate =
    parts.find((part) => !ignoredParts.has(part.toLowerCase())) ??
    parts[parts.length - 1] ??
    packageName;
  const cleaned = candidate.replace(/[-_]+/g, " ").trim();
  return cleaned ? cleaned.charAt(0).toUpperCase() + cleaned.slice(1) : "App";
};

const durationMinutes = (row: AppUsageRow | undefined): number =>
  Math.round((asNonNegativeNumber(row?.duration_ms) ?? 0) / 60000);

const parseFocusRule = (value: unknown): FocusRule | null => {
  if (!isRecord(value)) return null;

  const id = typeof value.id === "string" && value.id ? value.id : null;
  const appId = typeof value.appId === "string" && value.appId ? value.appId : null;
  const appName = typeof value.appName === "string" && value.appName ? value.appName : null;
  const allowedMinutes = asNonNegativeNumber(value.allowedMinutes);
  if (!id || !appId || !appName || allowedMinutes === null) return null;

  const activeHours = isRecord(value.activeHours) ? value.activeHours : {};
  const start = typeof activeHours.start === "string" ? activeHours.start : "00:00";
  const end = typeof activeHours.end === "string" ? activeHours.end : "00:00";
  const days = Array.isArray(value.days)
    ? value.days.filter((day): day is string => typeof day === "string")
    : [];
  const action = typeof value.action === "string" && FOCUS_ACTIONS.has(value.action)
    ? (value.action as FocusRule["action"])
    : "warn";

  return {
    id,
    appId,
    appName,
    appIcon: typeof value.appIcon === "string" && value.appIcon ? value.appIcon : "grid",
    allowedMinutes: Math.max(1, Math.round(allowedMinutes)),
    activeHours: { start, end },
    days,
    isEnabled: value.isEnabled === true,
    action,
  };
};

export const loadFocusRules = (): FocusRule[] => {
  try {
    const raw = settingsRepository.getJson<unknown>(FOCUS_RULES_KEY, []);
    if (!Array.isArray(raw)) return [];
    return raw
      .map(parseFocusRule)
      .filter((rule): rule is FocusRule => rule !== null);
  } catch {
    return [];
  }
};

export const persistFocusRules = (rules: FocusRule[]): void => {
  try {
    settingsRepository.setJson(FOCUS_RULES_KEY, rules);
  } catch {
    // Storage may not be open yet; keep the in-memory value as a graceful fallback.
  }
};

/** Persists a user-selected category for every day recorded for this package. */
export const persistAppCategory = (appId: string, category: AppCategory): void => {
  try {
    getDb().executeSync(`UPDATE app_usage SET category = ? WHERE package_name = ?`, [
      category,
      appId,
    ]);
  } catch {
    // Device data may be unavailable; the in-memory value still updates.
  }
};

export const hydrateUsageData = (now: Date = new Date()): UsageHydratedData => {
  const dayKeys = dayKeysEndingToday(USAGE_WINDOW_DAYS, now);
  const todayKey = dayKeys[dayKeys.length - 1] ?? "";
  const yesterdayKey = dayKeys[dayKeys.length - 2] ?? "";
  const rowsByDay = new Map<string, Map<string, AppUsageRow>>();

  for (const dayKey of dayKeys) {
    let rows: AppUsageRow[] = [];
    try {
      rows = usageRepository.findByDate(dayKey) ?? [];
    } catch {
      rows = [];
    }
    if (rows.length === 0) continue;

    for (const row of rows) {
      const packageName = typeof row.package_name === "string" ? row.package_name.trim() : "";
      if (!packageName) continue;

      const storedDay = toLocalDayKey(row.bucket_date) || dayKey;
      let byPackage = rowsByDay.get(storedDay);
      if (!byPackage) {
        byPackage = new Map<string, AppUsageRow>();
        rowsByDay.set(storedDay, byPackage);
      }

      const previous = byPackage.get(packageName);
      byPackage.set(
        packageName,
        previous
          ? {
              ...previous,
              duration_ms:
                (asNonNegativeNumber(previous.duration_ms) ?? 0) +
                (asNonNegativeNumber(row.duration_ms) ?? 0),
              launches:
                (asNonNegativeNumber(previous.launches) ?? 0) +
                (asNonNegativeNumber(row.launches) ?? 0),
            }
          : row,
      );
    }
  }

  const apps: AppUsageItem[] = [];
  for (const [packageName, dayRows] of rowsByDay.entries()) {
    const todayRow = todayKey ? dayRows.get(todayKey) : undefined;
    const categorySource =
      todayRow?.category ??
      dayKeys
        .slice()
        .reverse()
        .map((key) => dayRows.get(key)?.category)
        .find((value): value is string => typeof value === "string" && value.length > 0);
    const category = toAppCategory(categorySource ?? "other");
    const config = APP_CATEGORIES[category];

    apps.push({
      id: packageName,
      name: deriveAppName(packageName),
      icon: config.icon,
      category,
      todayMinutes: durationMinutes(todayRow),
      yesterdayMinutes: durationMinutes(yesterdayKey ? dayRows.get(yesterdayKey) : undefined),
      launchCountToday: Math.round(asNonNegativeNumber(todayRow?.launches) ?? 0),
      // There is no local notification counter in app_usage; zero means unavailable.
      notificationCountToday: 0,
      weeklyMinutes: dayKeys.map((key) => durationMinutes(dayRows.get(key))),
      hourlyMinutes: new Array<number>(HOURS_PER_DAY).fill(0),
      color: config.color,
    });
  }

  apps.sort((a, b) => b.todayMinutes - a.todayMinutes);

  return {
    apps,
    focusRules: loadFocusRules(),
    // These counters have no local data source; screens show a neutral zero.
    pickupsToday: 0,
    notificationsToday: 0,
  };
};
