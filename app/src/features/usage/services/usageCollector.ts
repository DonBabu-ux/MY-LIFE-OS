import { usageRepository } from "../../../db/repositories/usageRepository";
import { usageBridge } from "./usageBridge";

const dayBounds = (day: string): { startMs: number; endMs: number } => {
  const start = new Date(`${day}T00:00:00`).getTime();
  return { startMs: start, endMs: start + 86_400_000 - 1 };
};

export const usageCollector = {
  async syncDay(day: string): Promise<{ synced: boolean; records: number }> {
    if (!(await usageBridge.hasPermission())) {
      return { synced: false, records: 0 };
    }
    const { startMs, endMs } = dayBounds(day);
    const records = await usageBridge.getUsageForDate(startMs, endMs);
    usageRepository.replaceForDate(
      day,
      records.map((record) => ({
        packageName: record.packageName,
        durationMs: record.durationMs,
        launches: record.launches,
      })),
    );
    return { synced: true, records: records.length };
  },

  async syncToday(): Promise<{ synced: boolean; records: number }> {
    const day = new Date().toISOString().slice(0, 10);
    return this.syncDay(day);
  },
};
