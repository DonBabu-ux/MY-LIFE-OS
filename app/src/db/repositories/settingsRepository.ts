import { getDb } from '../client';
import type { SettingsRow } from '../types';

export const settingsRepository = {
  get(key: string, fallback?: string): string | undefined {
    const result = getDb().executeSync(
      `SELECT value FROM settings WHERE key = ? LIMIT 1`,
      [key],
    );
    const row = result.rows?.[0] as unknown as SettingsRow | undefined;
    return row?.value ?? fallback;
  },

  set(key: string, value: string): void {
    getDb().executeSync(
      `INSERT INTO settings (key, value) VALUES (?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      [key, value],
    );
  },

  getJson<T>(key: string, fallback: T): T {
    const raw = this.get(key);
    if (!raw) {
      return fallback;
    }
    try {
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  },

  setJson(key: string, value: unknown): void {
    this.set(key, JSON.stringify(value));
  },
};
