/**
 * Activity UI models and neutral defaults.
 *
 * Records come from SQLite; this file keeps only the shapes and labels used
 * by the screens.
 */

export interface ActivityToday {
  steps: number;
  stepsTarget: number;
  distanceKm: number;
  distanceTargetKm: number;
  activeMinutes: number;
  activeMinutesTarget: number;
  caloriesBurned: number;
  caloriesTarget: number;
  hourlySteps: number[]; // 24 hours: 0..23
}

export interface ActivityDay {
  date: string; // YYYY-MM-DD
  dayLabel: string; // Mon, Tue, etc.
  steps: number;
  stepsTarget: number;
  distanceKm: number;
  activeMinutes: number;
  caloriesBurned: number;
  goalAchieved: boolean;
  level: 0 | 1 | 2 | 3 | 4; // for heatmap intensity
}

export interface WorkoutItem {
  id: string;
  type: string;
  title: string;
  icon: string;
  startTime: string; // e.g. "07:30 AM"
  durationMinutes: number;
  distanceKm?: number;
  calories: number;
  avgHeartRate?: number;
}

export const mockTodayActivity: ActivityToday = {
  steps: 0,
  stepsTarget: 0,
  distanceKm: 0,
  distanceTargetKm: 0,
  activeMinutes: 0,
  activeMinutesTarget: 0,
  caloriesBurned: 0,
  caloriesTarget: 0,
  hourlySteps: new Array<number>(24).fill(0),
};

export const mockWeeklyActivity: ActivityDay[] = [];

export const mockActivityHistory: ActivityDay[] = [];

export const mockWorkouts: WorkoutItem[] = [];
