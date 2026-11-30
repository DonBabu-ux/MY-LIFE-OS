import { activityRepository } from "../../../db/repositories/activityRepository";
import { usageBridge } from "../../usage/services/usageBridge";

const dayBounds = (day: string): { startMs: number; endMs: number } => {
  const start = new Date(`${day}T00:00:00`).getTime();
  return { startMs: start, endMs: start + 86_400_000 - 1 };
};

export const activityCollector = {
  async syncToday(): Promise<{ synced: boolean; records: number }> {
    if (!(await usageBridge.hasPermission())) {
      return { synced: false, records: 0 };
    }
    const { startMs, endMs } = dayBounds(new Date().toISOString().slice(0, 10));
    const records = await usageBridge.getUsageForDate(startMs, endMs);
    // Map usage stats to activity records
    for (const record of records) {
      const packageName = record.packageName;
      const durationMs = record.durationMs;
      // Simple mapping: apps with significant foreground time count as active
      if (durationMs > 0) {
        activityRepository.upsert(
          new Date().toISOString().slice(0, 10),
          0, // steps not directly available from usage stats
          durationMs, // use duration as distance proxy
          durationMs
        );
      }
    }
    return { synced: true, records: records.length };
  },

  async syncWeek(): Promise<{ synced: boolean; records: number }> {
    const today = new Date();
    const startOfWeekMs = today.getTime() - today.getDay() * 86400000;
    const start = new Date(startOfWeekMs).toISOString().slice(0, 10);
    // We'll sync each day of the week
    const days: string[] = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(startOfWeekMs + i * 86400000);
      days.push(d.toISOString().slice(0, 10));
    }
    let totalRecords = 0;
    for (const day of days) {
      const { synced, records: r } = await this.syncDay(day);
      totalRecords += r;
    }
    return { synced: totalRecords > 0, records: totalRecords };
  },

  async syncDay(day: string): Promise<{ synced: boolean; records: number }> {
    if (!(await usageBridge.hasPermission())) {
      return { synced: false, records: 0 };
    }
    const { startMs, endMs } = dayBounds(day);
    const records = await usageBridge.getUsageForDate(startMs, endMs);
    for (const record of records) {
      activityRepository.upsert(
        day,
        0,
        record.durationMs,
        record.durationMs
      );
    }
    return { synced: true, records: records.length };
  },
};