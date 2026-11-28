/**
 * Diary Zustand store backed by SQLite.
 *
 * UI entity shapes stay exactly as defined in ../mock. Seed entries were
 * removed; hydrateDiary() is the only path that fills the store from disk.
 */

import { create } from "zustand";
import { uuidv4 } from "@security/uuid";
import { diaryRepository } from "../../../db/repositories/diaryRepository";
import { settingsRepository } from "../../../db/repositories/settingsRepository";
import type { DiaryEntryRow } from "../../../db/types";
import { MOODS, type DiaryEntry, type DiaryMedia, type MoodLevel } from "../mock";

// diary_entries has no columns for media or tags. They are stored as JSON in
// the local settings table through settingsRepository, never in memory only.
const EXTRAS_KEY = "diary.extras";

interface DiaryExtras {
  media?: DiaryMedia[];
  tags?: string[];
}

type ExtrasMap = Record<string, DiaryExtras>;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const readExtras = (): ExtrasMap => {
  let raw: unknown;
  try {
    raw = settingsRepository.getJson<unknown>(EXTRAS_KEY, null);
  } catch {
    return {};
  }
  if (!isRecord(raw)) return {};

  const result: ExtrasMap = {};
  for (const [id, value] of Object.entries(raw)) {
    if (isRecord(value)) result[id] = value as DiaryExtras;
  }
  return result;
};

const writeExtras = (extras: ExtrasMap): void => {
  settingsRepository.setJson(EXTRAS_KEY, extras);
};

const sanitizeMedia = (value: unknown): DiaryMedia[] => {
  if (!Array.isArray(value)) return [];
  return value.filter(isRecord).map((row) => {
    const type =
      row.type === "image" || row.type === "video" || row.type === "voice"
        ? row.type
        : "image";
    const media: DiaryMedia = {
      id: typeof row.id === "string" && row.id ? row.id : uuidv4(),
      type,
      uri: typeof row.uri === "string" ? row.uri : "",
      thumbColor:
        typeof row.thumbColor === "string" && row.thumbColor
          ? row.thumbColor
          : "#78909C",
    };
    if (typeof row.durationSec === "number" && Number.isFinite(row.durationSec)) {
      media.durationSec = row.durationSec;
    }
    if (typeof row.caption === "string") {
      media.caption = row.caption;
    }
    return media;
  });
};

const sanitizeTags = (value: unknown): string[] =>
  Array.isArray(value)
    ? value.filter((tag): tag is string => typeof tag === "string" && tag.length > 0)
    : [];

const parseMood = (raw: unknown): MoodLevel => {
  const numeric = Number(raw);
  if (Number.isInteger(numeric) && numeric >= 1 && numeric <= 5) {
    return numeric as MoodLevel;
  }
  if (typeof raw === "string") {
    const match = MOODS.find(
      (option) => option.label.toLowerCase() === raw.toLowerCase(),
    );
    if (match) return match.level;
  }
  return 3;
};

const validDate = (raw: unknown, fallback: string): string =>
  typeof raw === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : fallback;

const validIso = (raw: unknown, fallback: string): string =>
  typeof raw === "string" && raw.length > 0 ? raw : fallback;

const mapEntry = (row: DiaryEntryRow, extras: ExtrasMap): DiaryEntry => {
  const createdAtRaw = typeof row.created_at === "string" ? row.created_at : "";
  const fallbackDay = validDate(createdAtRaw.slice(0, 10), new Date().toISOString().slice(0, 10));
  const entryExtras = extras[row.id];
  return {
    id: row.id,
    date: validDate(row.entry_date, fallbackDay),
    title: typeof row.title === "string" && row.title ? row.title : undefined,
    body: typeof row.text === "string" ? row.text : "",
    mood: parseMood(row.mood),
    media: sanitizeMedia(entryExtras?.media),
    tags: sanitizeTags(entryExtras?.tags),
    isPrivate: Number(row.is_private) === 1,
    createdAt: validIso(row.created_at, new Date().toISOString()),
    updatedAt: validIso(row.updated_at, validIso(row.created_at, new Date().toISOString())),
  };
};

const persistEntryUpdate = (id: string, patch: Partial<DiaryEntryRow>): void => {
  const current = diaryRepository.findById(id);
  diaryRepository.update(id, {
    ...patch,
    sync_state: "local_only",
    version: (Number(current?.version ?? 1) || 1) + 1,
    updated_at: new Date().toISOString(),
  });
};

interface DiaryState {
  entries: DiaryEntry[];

  hydrateDiary: () => Promise<void>;

  // Actions
  addEntry: (entry: Omit<DiaryEntry, "id" | "createdAt" | "updatedAt">) => DiaryEntry;
  updateEntry: (id: string, changes: Partial<Omit<DiaryEntry, "id" | "createdAt">>) => void;
  deleteEntry: (id: string) => void;
  togglePrivate: (id: string) => void;

  // Selectors
  getEntryById: (id: string) => DiaryEntry | undefined;
  getEntriesForMonth: (year: number, month: number) => DiaryEntry[];
  getEntryForDate: (dateStr: string) => DiaryEntry | undefined;
  getMoodStreakDays: () => number;
}

/**
 * Loads all diary entries from SQLite plus their locally stored JSON extras.
 * Safe to call again after bootstrap or pull-to-refresh.
 */
export const hydrateDiary = async (): Promise<void> => {
  try {
    const rows = diaryRepository.findAll();
    const extras = readExtras();
    const entries = rows.map((row) => mapEntry(row, extras));
    useDiaryStore.setState({ entries });
  } catch {
    // Database may not be open yet; bootstrap wiring calls this again.
  }
};

export const useDiaryStore = create<DiaryState>((set, get) => ({
  entries: [],
  hydrateDiary,

  addEntry: (entry) => {
    const id = uuidv4();
    const now = new Date().toISOString();
    const newEntry: DiaryEntry = { ...entry, id, createdAt: now, updatedAt: now };

    diaryRepository.create({
      id,
      entry_date: entry.date,
      title: entry.title ?? null,
      text: entry.body,
      mood: String(entry.mood),
      is_private: entry.isPrivate ? 1 : 0,
      sync_state: "local_only",
      version: 1,
      created_at: now,
      updated_at: now,
    });
    writeExtras({ ...readExtras(), [id]: { media: entry.media, tags: entry.tags } });

    set((state) => ({ entries: [newEntry, ...state.entries] }));
    return newEntry;
  },

  updateEntry: (id, changes) => {
    const existing = get().entries.find((entry) => entry.id === id);
    if (!existing) return;

    const now = new Date().toISOString();
    const updated: DiaryEntry = {
      ...existing,
      ...changes,
      id,
      createdAt: existing.createdAt,
      updatedAt: now,
    };

    persistEntryUpdate(id, {
      entry_date: updated.date,
      title: updated.title ?? null,
      text: updated.body,
      mood: String(updated.mood),
      is_private: updated.isPrivate ? 1 : 0,
    });
    writeExtras({
      ...readExtras(),
      [id]: { media: updated.media, tags: updated.tags },
    });

    set((state) => ({
      entries: state.entries.map((entry) => (entry.id === id ? updated : entry)),
    }));
  },

  deleteEntry: (id) => {
    diaryRepository.hardDelete(id);
    const extras = readExtras();
    delete extras[id];
    writeExtras(extras);

    set((state) => ({ entries: state.entries.filter((entry) => entry.id !== id) }));
  },

  togglePrivate: (id) => {
    const entry = get().entries.find((item) => item.id === id);
    if (!entry) return;
    const isPrivate = !entry.isPrivate;
    const now = new Date().toISOString();

    persistEntryUpdate(id, { is_private: isPrivate ? 1 : 0 });
    set((state) => ({
      entries: state.entries.map((item) =>
        item.id === id ? { ...item, isPrivate, updatedAt: now } : item,
      ),
    }));
  },

  getEntryById: (id) => get().entries.find((entry) => entry.id === id),

  getEntriesForMonth: (year, month) =>
    get().entries.filter((entry) => {
      const date = new Date(entry.date);
      return date.getFullYear() === year && date.getMonth() === month;
    }),

  getEntryForDate: (dateStr) => get().entries.find((entry) => entry.date === dateStr),

  getMoodStreakDays: () => {
    const entries = get().entries;
    const today = new Date();
    let streak = 0;
    for (let i = 0; i < 365; i++) {
      const day = new Date(today);
      day.setDate(day.getDate() - i);
      const dateStr = day.toISOString().slice(0, 10);
      if (entries.some((entry) => entry.date === dateStr)) {
        streak++;
      } else {
        break;
      }
    }
    return streak;
  },
}));

try {
  void hydrateDiary().catch(() => {});
} catch {
  // Deferred to central bootstrap.
}
