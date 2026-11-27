/**
 * Shared types and option config for the Planner feature.
 *
 * Seed tasks were removed: tasks are loaded from SQLite by hydratePlanner().
 * Only entity shapes and UI option labels/colors live here.
 */

export type Priority = "low" | "medium" | "high" | "critical";
export type RecurrencePreset =
  | "none"
  | "daily"
  | "weekdays"
  | "weekly"
  | "biweekly"
  | "monthly"
  | "custom";

export interface Reminder {
  id: string;
  minutesBefore: number; // e.g. 0=at time, 15, 30, 60, 1440
}

export interface Task {
  id: string;
  title: string;
  notes?: string;
  priority: Priority;
  dueDate?: string;     // YYYY-MM-DD
  plannedStart?: string; // ISO datetime for day-view time-block
  plannedEnd?: string;   // ISO datetime
  recurrence: RecurrencePreset;
  reminders: Reminder[];
  isCompleted: boolean;
  completedAt?: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

// ---------------------------------------------------------------------------
// Priority config
// ---------------------------------------------------------------------------
export const PRIORITY_CONFIG: Record<
  Priority,
  { label: string; color: string; icon: string }
> = {
  low:      { label: "Low",      color: "#78909C", icon: "arrow-down-outline" },
  medium:   { label: "Medium",   color: "#FFA726", icon: "remove-outline" },
  high:     { label: "High",     color: "#FF7043", icon: "arrow-up-outline" },
  critical: { label: "Critical", color: "#EF5350", icon: "flame-outline" },
};

export const RECURRENCE_LABELS: Record<RecurrencePreset, string> = {
  none:     "Does not repeat",
  daily:    "Every day",
  weekdays: "Every weekday (Mon–Fri)",
  weekly:   "Every week",
  biweekly: "Every 2 weeks",
  monthly:  "Every month",
  custom:   "Custom…",
};

export const REMINDER_OPTIONS = [
  { label: "At time of task", value: 0 },
  { label: "5 minutes before", value: 5 },
  { label: "15 minutes before", value: 15 },
  { label: "30 minutes before", value: 30 },
  { label: "1 hour before", value: 60 },
  { label: "2 hours before", value: 120 },
  { label: "1 day before", value: 1440 },
];
