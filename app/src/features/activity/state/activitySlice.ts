/**
 * Activity Zustand store backed by local SQLite data.
 */

import { create } from "zustand";
import { uuidv4 } from "@security/uuid";
import {
  hydrateActivityData,
  applyStepsTargetToDays,
  persistStepsTarget,
  persistLocationEnabled,
  persistWorkouts,
} from "../services/activityService";

interface ActivityToday {
  date: string;
  totalSteps: number;
  activeMinutes: number;
  hourlySteps: number[];
}

interface ActivityDay {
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

interface WorkoutItem {
  id: string;
  date: string;
  type: string;
  durationMin: number;
  calories: number;
}

interface ActivityState {
  today: ActivityToday;
  weekly: ActivityDay[];
  history: ActivityDay[];
  workouts: WorkoutItem[];
  isLocationEnabled: boolean;

  // Actions
  hydrateActivity: (now?: Date) => void;
  toggleLocation: (val?: boolean) => void;
  updateStepsTarget: (target: number) => void;
  addWorkout: (item: Omit<WorkoutItem, "id">) => void;

  // Selectors
  getWeeklyAverageSteps: () => number;
  getDaysGoalReachedThisMonth: () => number;
}

const emptyToday = (): ActivityToday => ({
  date: new Date().toISOString().slice(0, 10),
  totalSteps: 0,
  activeMinutes: 0,
  hourlySteps: new Array(24).fill(0),
});

export const useActivityStore = create<ActivityState>((set, get) => ({
  today: emptyToday(),
  weekly: [] as ActivityDay[],
  history: [] as ActivityDay[],
  workouts: [],
  isLocationEnabled: false,

  hydrateActivity: (now?) => {
    let data: Partial<ActivityState>;
    try {
      const today = hydrateActivityData(now);
      data = { today };
    } catch {
      data = {
        today: emptyToday(),
        weekly: [],
        history: [],
        workouts: [],
        isLocationEnabled: false,
      };
    }
    set(data as any);
  },

  toggleLocation: (val) => {
    const next = typeof val === "boolean" ? val : !get().isLocationEnabled;
    persistLocationEnabled(next);
    set({ isLocationEnabled: next });
  },

  updateStepsTarget: (target) => {
    const nextTarget = Math.max(0, Math.round(target));
    persistStepsTarget(nextTarget);
    set((state) => ({
      today: { ...state.today, totalSteps: nextTarget },
      weekly: applyStepsTargetToDays(state.weekly, nextTarget),
      history: applyStepsTargetToDays(state.history, nextTarget),
    }));
  },

  addWorkout: (item) => {
    const newWorkout: WorkoutItem = { ...item, id: uuidv4() };
    const nextWorkouts = [newWorkout, ...get().workouts];
    persistWorkouts(nextWorkouts);
    set({ workouts: nextWorkouts });
  },

  getWeeklyAverageSteps: () => {
    const weekly = get().weekly;
    if (weekly.length === 0) return 0;
    const total = weekly.reduce((sum, day) => sum + day.steps, 0);
    return Math.round(total / weekly.length);
  },

  getDaysGoalReachedThisMonth: () => {
    return get().history.filter((day) => day.goalAchieved).length;
  },
}));

/** Named entry point for central post-bootstrap hydration. */
export const hydrateActivity = (now?: Date): void => {
  useActivityStore.getState().hydrateActivity(now);
};

// The database may not be open at import time; central wiring calls this again.
try {
  hydrateActivity();
} catch {
  // Keep neutral empty state when local data is unavailable.
}