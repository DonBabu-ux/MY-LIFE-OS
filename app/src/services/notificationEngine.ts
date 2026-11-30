/**
 * Smart Local Notification Engine
 *
 * Handles scheduling, rotation, and delivery of notifications
 * without requiring a notification server.
 *
 * Uses Android notification APIs with Capacitor fallback.
 * All templates and preferences stored locally in SQLite.
 */

export const NotificationCategory = {
  WelcomeBack: "welcome_back",
  AIProductivity: "ai_productivity",
  DocumentCompletion: "document_completion",
  StudyReminder: "study_reminder",
  LectureReminder: "lecture_reminder",
  TrialReminder: "trial_reminder",
  FeatureDiscovery: "feature_discovery",
  Promotional: "promotional",
  ProductivitySuggestion: "productivity_suggestion",
  NewFeatureAnnouncement: "new_feature_announcement",
} as const;

export type NotificationCategory = (typeof NotificationCategory)[keyof typeof NotificationCategory];

export const FrequencyLimit = {
  NONE: "none",
  ONCE_DAILY: "once_daily",
  ONCE_WEEKLY: "once_weekly",
  ONCE_MONTHLY: "once_monthly",
} as const;

export type FrequencyLimit = (typeof FrequencyLimit)[keyof typeof FrequencyLimit];

export const QuietHours = {
  OFF: "off",
  SIX_PM_TO_EIGHT_AM: "6pm-8am",
  MIDNIGHT_TO_SIX_AM: "midnight-6am",
  USER_DEFINED: "user_defined",
} as const;

/** Notification template library */
export const notificationTemplates: Record<string, { text: string; category: NotificationCategory }> = {
  [NotificationCategory.WelcomeBack + ":first"]: {
    text: "Your ideas are still waiting to become something remarkable.",
    category: NotificationCategory.WelcomeBack,
  },
  [NotificationCategory.WelcomeBack + ":second"]: {
    text: "Welcome back! There's more to explore in MyLifeOS.",
    category: NotificationCategory.WelcomeBack,
  },
  [NotificationCategory.WelcomeBack + ":third"]: {
    text: "Missed you! Your AI workspace has fresh tricks waiting.",
    category: NotificationCategory.WelcomeBack,
  },
  [NotificationCategory.AIProductivity + ":idea"]: {
    text: "Your AI workspace has a few tricks you haven't explored yet.",
    category: NotificationCategory.AIProductivity,
  },
  [NotificationCategory.AIProductivity + ":second"]: {
    text: "Try asking your AI to summarize today's notes.",
    category: NotificationCategory.AIProductivity,
  },
  [NotificationCategory.AIProductivity + ":third"]: {
    text: "Your next productive session could start with just five minutes.",
    category: NotificationCategory.AIProductivity,
  },
  [NotificationCategory.DocumentCompletion + ":first"]: {
    text: "That unfinished document deserves a second look.",
    category: NotificationCategory.DocumentCompletion,
  },
  [NotificationCategory.DocumentCompletion + ":second"]: {
    text: "Want to continue where you left off?",
    category: NotificationCategory.DocumentCompletion,
  },
  [NotificationCategory.DocumentCompletion + ":third"]: {
    text: "Progress saves. Your draft is waiting for your return.",
    category: NotificationCategory.DocumentCompletion,
  },
  [NotificationCategory.StudyReminder + ":first"]: {
    text: "Your next productive session could start with just five minutes.",
    category: NotificationCategory.StudyReminder,
  },
  [NotificationCategory.StudyReminder + ":second"]: {
    text: "Set a goal and achieve it. Your future self will thank you.",
    category: NotificationCategory.StudyReminder,
  },
  [NotificationCategory.StudyReminder + ":third"]: {
    text: "Small steps every day add up to big results.",
    category: NotificationCategory.StudyReminder,
  },
  [NotificationCategory.LectureReminder + ":first"]: {
    text: "Your next lecture recording session is scheduled.",
    category: NotificationCategory.LectureReminder,
  },
  [NotificationCategory.LectureReminder + ":second"]: {
    text: "Review your transcript notes. Something important might be waiting.",
    category: NotificationCategory.LectureReminder,
  },
  [NotificationCategory.LectureReminder + ":third"]: {
    text: "New lecture materials are available. Check your recordings.",
    category: NotificationCategory.LectureReminder,
  },
  [NotificationCategory.TrialReminder + ":first"]: {
    text: "Your 30-day free trial is halfway done. Discover premium features.",
    category: NotificationCategory.TrialReminder,
  },
  [NotificationCategory.TrialReminder + ":second"]: {
    text: "Don't miss out. Your trial ends soon. Upgrade anytime.",
    category: NotificationCategory.TrialReminder,
  },
  [NotificationCategory.TrialReminder + ":third"]: {
    text: "Free trial ending. Keep your progress and upgrade to Premium.",
    category: NotificationCategory.TrialReminder,
  },
  [NotificationCategory.FeatureDiscovery + ":first"]: {
    text: "Your digital workspace is ready. Come make something useful.",
    category: NotificationCategory.FeatureDiscovery,
  },
  [NotificationCategory.FeatureDiscovery + ":second"]: {
    text: "There's more to MyLifeOS than you've discovered so far.",
    category: NotificationCategory.FeatureDiscovery,
  },
  [NotificationCategory.FeatureDiscovery + ":third"]: {
    text: "Try the new document scanner. It's faster than you think.",
    category: NotificationCategory.FeatureDiscovery,
  },
  [NotificationCategory.Promotional + ":first"]: {
    text: "Special offer: Extend your trial for 14 more days.",
    category: NotificationCategory.Promotional,
  },
  [NotificationCategory.Promotional + ":second"]: {
    text: "Annual Premium gets you 2 months free.",
    category: NotificationCategory.Promotional,
  },
  [NotificationCategory.Promotional + ":third"]: {
    text: "AI Power Pack: Double your usage allowance.",
    category: NotificationCategory.Promotional,
  },
  [NotificationCategory.ProductivitySuggestion + ":first"]: {
    text: "Your ideas are still waiting to become something remarkable.",
    category: NotificationCategory.ProductivitySuggestion,
  },
  [NotificationCategory.ProductivitySuggestion + ":second"]: {
    text: "That unfinished document deserves a second look.",
    category: NotificationCategory.ProductivitySuggestion,
  },
  [NotificationCategory.ProductivitySuggestion + ":third"]: {
    text: "Your digital workspace is ready. Come make something useful.",
    category: NotificationCategory.ProductivitySuggestion,
  },
  [NotificationCategory.NewFeatureAnnouncement + ":first"]: {
    text: "We've added new features to MyLifeOS. Check them out!",
    category: NotificationCategory.NewFeatureAnnouncement,
  },
  [NotificationCategory.NewFeatureAnnouncement + ":second"]: {
    text: "Your feedback shaped our latest updates. Try them now.",
    category: NotificationCategory.NewFeatureAnnouncement,
  },
  [NotificationCategory.NewFeatureAnnouncement + ":third"]: {
    text: "Explore the newest addition to MyLifeOS's toolkit.",
    category: NotificationCategory.NewFeatureAnnouncement,
  },
};

/** Get a random template from a category, avoiding recently used ones */
export const getTemplate = (
  category: NotificationCategory,
  recentlyUsed: Set<string> = new Set()
): { key: string; text: string; category: NotificationCategory } | null => {
  const candidates: string[] = [];
  for (const [key, template] of Object.entries(notificationTemplates)) {
    if (template.category === category && !recentlyUsed.has(key)) {
      candidates.push(key);
    }
  }

  if (candidates.length === 0) {
    for (const [key, template] of Object.entries(notificationTemplates)) {
      if (template.category === category) {
        return { key, text: template.text, category };
      }
    }
    return null;
  }

  const randomIndex = Math.floor(Math.random() * candidates.length);
  const key = candidates[randomIndex];
  return { key, text: notificationTemplates[key].text, category };
};

/** Mark a template as recently used */
export const markTemplateUsed = (key: string, usedKeys: Set<string>, maxCount = 20) => {
  usedKeys.add(key);
  if (usedKeys.size > maxCount) {
    const arr = Array.from(usedKeys);
    usedKeys.clear();
    usedKeys.add(arr.at(-maxCount)!);
  }
};

/** Record a notification as sent to history */
export const recordNotification = (
  params: { userId?: string; templateKey: string; category: NotificationCategory; sentAt: string }
) => {
  // In a full implementation, this would write to the notification_history table
  console.log("Notification recorded:", params);
};

/** Get recent notifications for a user */
export const getRecentNotifications = (userId: string, limit = 20) => {
  // In a full implementation, this would query the notification_history table
  return [];
};

/** Get notification preferences for a user */
export const getNotificationPreferences = (userId: string) => {
  // In a full implementation, this would query the notification_preferences table
  return {
    categories: [],
    quietHoursStart: "",
    quietHoursEnd: "",
    frequencyLimit: FrequencyLimit.NONE,
    enabled: true,
  };
};

/** Update notification preferences */
export const updateNotificationPreferences = ({
  userId,
  categories,
  quietHoursStart,
  quietHoursEnd,
  frequencyLimit,
  enabled,
}: {
  userId: string;
  categories: string[];
  quietHoursStart?: string;
  quietHoursEnd?: string;
  frequencyLimit?: FrequencyLimit;
  enabled?: boolean;
}) => {
  // In a full implementation, this would update the notification_preferences table
  console.log("Notification preferences updated:", { userId, categories, quietHoursStart, quietHoursEnd, frequencyLimit, enabled });
};

/** Quiet hours check */
export const isQuietHours = (date: Date, quietHoursStart?: string, quietHoursEnd?: string): boolean => {
  if (!quietHoursStart || !quietHoursEnd) return false;

  const hours = date.getHours();
  const start = parseInt(quietHoursStart.split(":")[0]);
  const end = parseInt(quietHoursEnd.split(":")[0]);

  if (start < end) {
    return hours >= start && hours < end;
  } else {
    // Overnight quiet hours (e.g., 10pm to 6am)
    return hours >= start || hours < end;
  }
};

/** Notification priority based on category */
export const getNotificationPriority = (category: NotificationCategory): number => {
  const priorities: Record<NotificationCategory, number> = {
    [NotificationCategory.WelcomeBack]: 2,
    [NotificationCategory.TrialReminder]: 2,
    [NotificationCategory.AIProductivity]: 1,
    [NotificationCategory.DocumentCompletion]: 1,
    [NotificationCategory.StudyReminder]: 1,
    [NotificationCategory.LectureReminder]: 1,
    [NotificationCategory.FeatureDiscovery]: 1,
    [NotificationCategory.ProductivitySuggestion]: 0,
    [NotificationCategory.Promotional]: 0,
    [NotificationCategory.NewFeatureAnnouncement]: 1,
  };
  return priorities[category] || 0;
};