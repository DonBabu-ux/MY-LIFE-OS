/**
 * Phone Usage UI models and neutral defaults.
 *
 * Records are loaded from SQLite by the feature service. This file keeps only
 * the shapes, labels and colors that screens rely on.
 */

export type AppCategory =
  | "social"
  | "productivity"
  | "entertainment"
  | "communication"
  | "utilities"
  | "finance"
  | "health"
  | "other";

export interface CategoryConfig {
  key: AppCategory;
  label: string;
  icon: string;
  color: string;
}

export const APP_CATEGORIES: Record<AppCategory, CategoryConfig> = {
  social: { key: "social", label: "Social", icon: "share-2", color: "#EC4899" },
  productivity: { key: "productivity", label: "Productivity", icon: "check-circle", color: "#3B82F6" },
  entertainment: { key: "entertainment", label: "Entertainment", icon: "play-circle", color: "#8B5CF6" },
  communication: { key: "communication", label: "Communication", icon: "message-circle", color: "#10B981" },
  utilities: { key: "utilities", label: "Utilities", icon: "tool", color: "#64748B" },
  finance: { key: "finance", label: "Finance", icon: "dollar-sign", color: "#F59E0B" },
  health: { key: "health", label: "Health & Fitness", icon: "heart", color: "#EF4444" },
  other: { key: "other", label: "Other", icon: "grid", color: "#94A3B8" },
};

export const APP_CATEGORY_KEYS = Object.keys(APP_CATEGORIES) as AppCategory[];

export interface AppUsageItem {
  id: string;
  name: string;
  icon: string;
  category: AppCategory;
  todayMinutes: number;
  yesterdayMinutes: number;
  launchCountToday: number;
  notificationCountToday: number;
  weeklyMinutes: number[]; // 7 days: [Mon, Tue, Wed, Thu, Fri, Sat, Sun]
  hourlyMinutes: number[]; // 24 hours: 0..23
  color: string;
}

export interface FocusRule {
  id: string;
  appId: string;
  appName: string;
  appIcon: string;
  allowedMinutes: number;
  activeHours: { start: string; end: string };
  days: string[]; // e.g. ["Mon", "Tue", "Wed", "Thu", "Fri"]
  isEnabled: boolean;
  action: "block" | "warn" | "grayscale";
}

export const mockApps: AppUsageItem[] = [];

export const mockFocusRules: FocusRule[] = [];

export const mockUsageOverview = {
  todayTotalMinutes: 0,
  yesterdayTotalMinutes: 0,
  goalMinutes: 0,
  pickupsToday: 0,
  pickupsYesterday: 0,
  notificationsToday: 0,
  notificationsYesterday: 0,
  weeklyTrend: [] as number[],
  dayLabels: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
};

export const formatDuration = (totalMinutes: number): string => {
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours === 0) return `${mins}m`;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${mins}m`;
};
