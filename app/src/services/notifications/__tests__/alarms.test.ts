import {
  advanceReminder,
  nextOccurrence,
  stableNotificationId,
  type RepeatRule,
} from "../alarms";

describe("notification alarms", () => {
  it("derives stable positive notification IDs", () => {
    const first = stableNotificationId("task-abc");
    const second = stableNotificationId("task-abc");
    expect(first).toBe(second);
    expect(first).toBeGreaterThan(0);
    expect(stableNotificationId("task-xyz")).not.toBe(first);
  });

  it.each<RepeatRule>([
    "daily",
    "weekly",
    "monthly",
    "yearly",
    "every:15",
    null,
  ])("computes the next occurrence for %s", (rule) => {
    const from = new Date("2026-01-10T09:00:00.000Z");
    const next = nextOccurrence(rule, from);
    if (rule === null) {
      expect(next).toBeNull();
      return;
    }
    expect(next).not.toBeNull();
    expect(next!.getTime()).toBeGreaterThan(from.getTime());
  });

  it("applies advance reminders", () => {
    const fireAt = new Date("2026-01-10T09:00:00.000Z");
    expect(advanceReminder(fireAt, 30).toISOString()).toBe("2026-01-10T08:30:00.000Z");
    expect(advanceReminder(fireAt, 0)).toEqual(fireAt);
  });
});
