export type RepeatRule =
  | "daily"
  | "weekly"
  | "monthly"
  | "yearly"
  | `every:${number}`
  | null;

/** Stable, positive 31-bit notification ID for a stable local record ID. */
export const stableNotificationId = (id: string): number => {
  let hash = 0;
  for (let index = 0; index < id.length; index += 1) {
    hash = (hash * 31 + id.charCodeAt(index)) | 0;
  }
  return Math.abs(hash % 2_000_000_000) + 1;
};

export const nextOccurrence = (rule: RepeatRule, from: Date): Date | null => {
  if (!rule) return null;
  const next = new Date(from.getTime());
  switch (rule) {
    case "daily":
      next.setDate(next.getDate() + 1);
      return next;
    case "weekly":
      next.setDate(next.getDate() + 7);
      return next;
    case "monthly":
      next.setMonth(next.getMonth() + 1);
      return next;
    case "yearly":
      next.setFullYear(next.getFullYear() + 1);
      return next;
    default:
      if (rule.startsWith("every:")) {
        const minutes = Number(rule.slice(6));
        if (Number.isFinite(minutes) && minutes > 0) {
          return new Date(from.getTime() + minutes * 60_000);
        }
      }
      return null;
  }
};

export const advanceReminder = (
  fireAt: Date,
  advanceMinutes: number,
): Date => new Date(fireAt.getTime() - Math.max(0, advanceMinutes) * 60_000);
