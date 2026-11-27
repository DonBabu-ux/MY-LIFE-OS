/**
 * Local-only activity data access.
 *
 * Reads real activity_records rows through the shared repository. Targets,
 * workouts and the route-tracking preference have no dedicated table, so they
 * are stored as JSON under namespaced settings keys.
 */

import { activityRepository } from "../../../db/repositories/activityRepository";
import { settingsRepository } from "../../../db/repositories/settingsRepository";
import type { ActivityRecordRow } from "../../../db/types";
import {
  mockTodayActivity,
  type ActivityDay,
  type ActivityToday,
  type WorkoutItem,
} from "../mock";

const STEPS_TARGET_KEY = "activity.stepsTarget";
const WORKOUTS_KEY = "activity.workouts";
const LOCATION_ENABLED_KEY = "activity.locationEnabled";
const HISTORY_WINDOW_DAYS = 28;
const WEEK_WINDOW_DAYS = 7;
const HOURS_PER_DAY = 24;
const WEEKDAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

type ActivitySourceRow = ActivityRecordRow & { entry_date?: string | null };

export interface ActivityHydratedData {
  today: ActivityToday;
  weekly: ActivityDay[];
  history: ActivityDay[];
  workouts: WorkoutItem[];
  isLocationEnabled: boolean;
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

export const getLocalDayKey = (now: Date = new Date()): string => formatDayKey(now);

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

const intensityLevel = (ratio: number): ActivityDay["level"] => {
  if (ratio <= 0) return 0;
  if (ratio < 0.25) return 1;
  if (ratio < 0.5) return 2;
  if (ratio < 1) return 3;
  return 4;
};

const storedRowDay = (row: ActivitySourceRow): string => {
  if (typeof row.entry_date === "string" && row.entry_date.trim()) return row.entry_date;
  return row.bucket_date;
};

const mapActivityRow = (
  row: ActivitySourceRow,
  fallbackDay: string,
  stepsTarget: number,
): ActivityDay | null => {
  const date = toLocalDayKey(storedRowDay(row)) || fallbackDay;
  const localDate = parseLocalDay(date);
  if (!localDate) return null;

  const steps = Math.round(asNonNegativeNumber(row.steps) ?? 0);
  const distanceKm = Math.round(((asNonNegativeNumber(row.distance_m) ?? 0) / 1000) * 10) / 10;
  const activeMinutes = Math.round((asNonNegativeNumber(row.active_ms) ?? 0) / 60000);
  const ratio = stepsTarget > 0 ? steps / stepsTarget : 0;

  return {
    date,
    dayLabel: WEEKDAY_LABELS[localDate.getDay()] ?? "",
    steps,
    stepsTarget,
    distanceKm,
    activeMinutes,
    // There is no calories column in activity_records.
    caloriesBurned: 0,
    goalAchieved: stepsTarget > 0 && steps >= stepsTarget,
    level: intensityLevel(ratio),
  };
};

export const applyStepsTargetToDays = (
  days: ActivityDay[],
  stepsTarget: number,
): ActivityDay[] =>
  days.map((day) => {
    const ratio = stepsTarget > 0 ? day.steps / stepsTarget : 0;
    return {
      ...day,
      stepsTarget,
      goalAchieved: stepsTarget > 0 && day.steps >= stepsTarget,
      level: intensityLevel(ratio),
    };
  });

export const loadStepsTarget = (): number => {
  try {
    return Math.round(asNonNegativeNumber(settingsRepository.getJson<unknown>(STEPS_TARGET_KEY, 0)) ?? 0);
  } catch {
    return 0;
  }
};

export const persistStepsTarget = (target: number): void => {
  try {
    settingsRepository.setJson(STEPS_TARGET_KEY, Math.max(0, Math.round(target)));
  } catch {
    // Storage may not be open yet; keep the in-memory value as a fallback.
  }
};

const parseWorkout = (value: unknown): WorkoutItem | null => {
  if (!isRecord(value)) return null;

  const id = typeof value.id === "string" && value.id ? value.id : null;
  const type = typeof value.type === "string" && value.type ? value.type : null;
  const title = typeof value.title === "string" && value.title ? value.title : null;
  const icon = typeof value.icon === "string" && value.icon ? value.icon : null;
  const startTime = typeof value.startTime === "string" && value.startTime ? value.startTime : null;
  const duration = asNonNegativeNumber(value.durationMinutes);
  const calories = asNonNegativeNumber(value.calories);
  if (!id || !type || !title || !icon || !startTime || duration === null || calories === null) {
    return null;
  }

  const distance = asNonNegativeNumber(value.distanceKm);
  const heartRate = asNonNegativeNumber(value.avgHeartRate);
  return {
    id,
    type,
    title,
    icon,
    startTime,
    durationMinutes: Math.round(duration),
    calories: Math.round(calories),
    ...(distance !== null ? { distanceKm: Math.round(distance * 10) / 10 } : {}),
    ...(heartRate !== null ? { avgHeartRate: Math.round(heartRate) } : {}),
  };
};

export const loadWorkouts = (): WorkoutItem[] => {
  try {
    const raw = settingsRepository.getJson<unknown>(WORKOUTS_KEY, []);
    if (!Array.isArray(raw)) return [];
    return raw.map(parseWorkout).filter((workout): workout is WorkoutItem => workout !== null);
  } catch {
    return [];
  }
};

export const persistWorkouts = (workouts: WorkoutItem[]): void => {
  try {
    settingsRepository.setJson(WORKOUTS_KEY, workouts);
  } catch {
    // Storage may not be open yet; keep the in-memory value as a fallback.
  }
};

export const loadLocationEnabled = (): boolean => {
  try {
    return settingsRepository.getJson<unknown>(LOCATION_ENABLED_KEY, false) === true;
  } catch {
    return false;
  }
};

export const persistLocationEnabled = (enabled: boolean): void => {
  try {
    settingsRepository.setJson(LOCATION_ENABLED_KEY, enabled);
  } catch {
    // Storage may not be open yet; keep the in-memory value as a fallback.
  }
};

export const hydrateActivityData = (now: Date = new Date()): ActivityHydratedData => {
  const historyKeys = dayKeysEndingToday(HISTORY_WINDOW_DAYS, now);
  const weekKeys = dayKeysEndingToday(WEEK_WINDOW_DAYS, now);
  const weekKeySet = new Set(weekKeys);
  const todayKey = historyKeys[historyKeys.length - 1] ?? "";
  const stepsTarget = loadStepsTarget();

  const history: ActivityDay[] = [];
  let todayRow: ActivityDay | null = null;

  for (const dayKey of historyKeys) {
    let row: ActivitySourceRow | null = null;
    try {
      row = activityRepository.findByDate(dayKey) as ActivitySourceRow | null;
    } catch {
      row = null;
    }
    if (!row) continue;

    const day = mapActivityRow(row, dayKey, stepsTarget);
    if (!day) continue;
    history.push(day);
    if (day.date === todayKey) todayRow = day;
  }

  const today: ActivityToday = {
    ...mockTodayActivity,
    hourlySteps: [...mockTodayActivity.hourlySteps],
    stepsTarget,
    ...(todayRow
      ? {
          steps: todayRow.steps,
          distanceKm: todayRow.distanceKm,
          activeMinutes: todayRow.activeMinutes,
        }
      : {}),
  };

  return {
    today,
    weekly: history.filter((day) => weekKeySet.has(day.date)),
    history,
    workouts: loadWorkouts(),
    isLocationEnabled: loadLocationEnabled(),
  };
};
