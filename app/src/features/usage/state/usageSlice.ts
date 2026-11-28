/**
 * Phone Usage Zustand store backed by local SQLite data.
 */

import { create } from "zustand";
import { uuidv4 } from "@security/uuid";
import {
  APP_CATEGORIES,
  type AppUsageItem,
  type FocusRule,
  type AppCategory,
} from "../mock";
import {
  hydrateUsageData,
  persistAppCategory,
  persistFocusRules,
} from "../services/usageService";

interface CategoryStat {
  category: AppCategory;
  minutes: number;
  percentage: number;
  color: string;
  label: string;
  icon: string;
}

interface UsageState {
  apps: AppUsageItem[];
  focusRules: FocusRule[];
  pickupsToday: number;
  notificationsToday: number;

  // Actions
  hydrateUsage: (now?: Date) => void;
  updateAppCategory: (appId: string, category: AppCategory) => void;
  addFocusRule: (rule: Omit<FocusRule, "id">) => string;
  updateFocusRule: (ruleId: string, updates: Partial<FocusRule>) => void;
  deleteFocusRule: (ruleId: string) => void;
  toggleFocusRule: (ruleId: string) => void;

  // Selectors
  getAppById: (id: string) => AppUsageItem | undefined;
  getFocusRuleByAppId: (appId: string) => FocusRule | undefined;
  getTopApps: (limit?: number) => AppUsageItem[];
  getTodayTotalMinutes: () => number;
  getYesterdayTotalMinutes: () => number;
  getWeeklyTrend: () => number[];
  getCategoryBreakdown: () => CategoryStat[];
}

export const useUsageStore = create<UsageState>((set, get) => ({
  apps: [],
  focusRules: [],
  pickupsToday: 0,
  notificationsToday: 0,

  hydrateUsage: (now) => {
    let data: Pick<UsageState, "apps" | "focusRules" | "pickupsToday" | "notificationsToday">;
    try {
      data = hydrateUsageData(now);
    } catch {
      data = { apps: [], focusRules: [], pickupsToday: 0, notificationsToday: 0 };
    }
    set(data);
  },

  updateAppCategory: (appId, category) => {
    const app = get().apps.find((item) => item.id === appId);
    if (!app) return;

    persistAppCategory(appId, category);
    set((state) => ({
      apps: state.apps.map((item) => (item.id === appId ? { ...item, category } : item)),
    }));
  },

  addFocusRule: (ruleData) => {
    const id = uuidv4();
    const newRule: FocusRule = { ...ruleData, id };
    const nextRules = [newRule, ...get().focusRules];
    persistFocusRules(nextRules);
    set({ focusRules: nextRules });
    return id;
  },

  updateFocusRule: (ruleId, updates) => {
    const nextRules = get().focusRules.map((rule) =>
      rule.id === ruleId ? { ...rule, ...updates } : rule,
    );
    persistFocusRules(nextRules);
    set({ focusRules: nextRules });
  },

  deleteFocusRule: (ruleId) => {
    const nextRules = get().focusRules.filter((rule) => rule.id !== ruleId);
    persistFocusRules(nextRules);
    set({ focusRules: nextRules });
  },

  toggleFocusRule: (ruleId) => {
    const nextRules = get().focusRules.map((rule) =>
      rule.id === ruleId ? { ...rule, isEnabled: !rule.isEnabled } : rule,
    );
    persistFocusRules(nextRules);
    set({ focusRules: nextRules });
  },

  getAppById: (id) => {
    return get().apps.find((item) => item.id === id);
  },

  getFocusRuleByAppId: (appId) => {
    return get().focusRules.find((rule) => rule.appId === appId);
  },

  getTopApps: (limit = 5) => {
    return [...get().apps]
      .sort((a, b) => b.todayMinutes - a.todayMinutes)
      .slice(0, limit);
  },

  getTodayTotalMinutes: () => {
    return get().apps.reduce((sum, app) => sum + app.todayMinutes, 0);
  },

  getYesterdayTotalMinutes: () => {
    return get().apps.reduce((sum, app) => sum + app.yesterdayMinutes, 0);
  },

  getWeeklyTrend: () => {
    const daysCount = 7;
    const totals = new Array<number>(daysCount).fill(0);
    for (const app of get().apps) {
      const minutes = app.weeklyMinutes ?? [];
      for (let index = 0; index < Math.min(daysCount, minutes.length); index += 1) {
        totals[index] += minutes[index] ?? 0;
      }
    }
    return totals;
  },

  getCategoryBreakdown: () => {
    const apps = get().apps;
    const totalsByCategory: Record<AppCategory, number> = {
      social: 0,
      productivity: 0,
      entertainment: 0,
      communication: 0,
      utilities: 0,
      finance: 0,
      health: 0,
      other: 0,
    };

    let total = 0;
    for (const app of apps) {
      totalsByCategory[app.category] = (totalsByCategory[app.category] || 0) + app.todayMinutes;
      total += app.todayMinutes;
    }

    if (total === 0) total = 1;

    const list: CategoryStat[] = [];
    (Object.keys(totalsByCategory) as AppCategory[]).forEach((category) => {
      const minutes = totalsByCategory[category];
      if (minutes > 0) {
        const config = APP_CATEGORIES[category];
        list.push({
          category,
          minutes,
          percentage: Math.round((minutes / total) * 100),
          color: config.color,
          label: config.label,
          icon: config.icon,
        });
      }
    });

    return list.sort((a, b) => b.minutes - a.minutes);
  },
}));

/** Named entry point for central post-bootstrap hydration. */
export const hydrateUsage = (now?: Date): void => {
  useUsageStore.getState().hydrateUsage(now);
};

// The database may not be open at import time; central wiring calls this again.
try {
  hydrateUsage();
} catch {
  // Keep neutral empty state when local data is unavailable.
}
