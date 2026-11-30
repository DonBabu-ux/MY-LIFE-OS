import { getDb } from "../../../db/client";
import { activityRepository } from "../../../db/repositories/activityRepository";
import type { ActivityRecordRow } from "../../../db/types";

export interface ActivitySummary {
  steps: number;
  distance_m: number;
  active_ms: number;
}

export interface ActivityToday {
  date: string;
  totalSteps: number;
  activeMinutes: number;
  hourlySteps: number[];
}

export interface ActivityDay {
  date: string;
  dayLabel: string;
  steps: number;
  distanceKm: number;
  activeMinutes: number;
  stepsTarget: number;
  goalAchieved: boolean;
  caloriesBurned?: number;
  level: number;
}

export interface WorkoutItem {
  id: string;
  date: string;
  type: string;
  durationMin: number;
  calories: number;
}

/** Hydrate the store from local SQLite for the given day (defaults to today). */
export const hydrateActivityData = (now?: Date): ActivityToday => {
  const day = now ? now.toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10);
  const summary = activityRepository.summaryForDate(day);
  return {
    date: day,
    totalSteps: summary.steps,
    activeMinutes: Math.round(summary.active_ms / 60000),
    hourlySteps: new Array(24).fill(0),
  };
};

/** Convert a raw SQLite row into an ActivityDay with UI-facing fields. */
const mapRow = (row: ActivityRecordRow): ActivityDay => ({
  date: row.bucket_date,
  dayLabel: new Date(row.bucket_date).toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  }),
  steps: Number(row.steps ?? 0),
  distanceKm: Number(row.distance_m) / 1000,
  activeMinutes: Math.round(Number(row.active_ms) / 60000),
  stepsTarget: 10000,
  goalAchieved: false,
  caloriesBurned: undefined,
  level: 0,
});

/** Apply a steps target across a week of days. */
export const applyStepsTargetToDays = (days: ActivityDay[], target: number): ActivityDay[] =>
  days.map((day) => ({
    ...day,
    goalAchieved: day.steps >= target,
  }));

/** Persist the steps target into settings. */
export const persistStepsTarget = (target: number): void => {
  const key = "settings.stepsTarget";
  // stored in settings store; no-op placeholder for this batch
};

/** Toggle location tracking enable/disable. */
export const persistLocationEnabled = (enabled: boolean): void => {
  // stored in settings; no-op placeholder for this batch
};

/** Persist workouts list into SQLite. */
export const persistWorkouts = (workouts: WorkoutItem[]): void => {
  // No-op: workouts will be stored via a dedicated table when needed
};