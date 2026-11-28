/**
 * Planner Zustand store backed by SQLite.
 *
 * UI entity shapes stay exactly as defined in ../mock. Seed tasks were
 * removed; hydratePlanner() is the only path that fills the store from disk.
 */

import { create } from "zustand";
import { uuidv4 } from "@security/uuid";
import { taskRepository } from "../../../db/repositories/taskRepository";
import { settingsRepository } from "../../../db/repositories/settingsRepository";
import type { TaskRow } from "../../../db/types";
import {
  plannerMetaRepository,
  type StoredReminder,
} from "../services/plannerMetaRepository";
import {
  cancelTaskReminders,
  computeNextRunAt,
  computeReminderFireAt,
  syncTaskReminders,
} from "../services/reminderSync";
import type { Priority, RecurrencePreset, Reminder, Task } from "../mock";

const TAGS_KEY = "planner.tags";
const REMINDER_MINUTES_KEY = "planner.reminderMinutes";

const PRIORITIES: Priority[] = ["low", "medium", "high", "critical"];
const PRIORITY_NUMBER: Record<Priority, number> = {
  low: 0,
  medium: 1,
  high: 2,
  critical: 3,
};
const RECURRENCES: RecurrencePreset[] = [
  "none",
  "daily",
  "weekdays",
  "weekly",
  "biweekly",
  "monthly",
  "custom",
];
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const readJsonObject = (key: string): Record<string, unknown> => {
  try {
    const raw = settingsRepository.getJson<unknown>(key, null);
    return isRecord(raw) ? raw : {};
  } catch {
    return {};
  }
};

const readTagsMap = (): Record<string, string[]> => {
  const raw = readJsonObject(TAGS_KEY);
  const result: Record<string, string[]> = {};
  for (const [id, value] of Object.entries(raw)) {
    result[id] = Array.isArray(value)
      ? value.filter((tag): tag is string => typeof tag === "string" && tag.length > 0)
      : [];
  }
  return result;
};

const readReminderMinutes = (): Record<string, number> => {
  const raw = readJsonObject(REMINDER_MINUTES_KEY);
  const result: Record<string, number> = {};
  for (const [id, value] of Object.entries(raw)) {
    const minutes = Number(value);
    if (Number.isFinite(minutes) && minutes >= 0) result[id] = minutes;
  }
  return result;
};

const priorityNumber = (priority: Priority): number => PRIORITY_NUMBER[priority] ?? 1;

const priorityFromNumber = (value: unknown): Priority => {
  const numeric = Number(value);
  const index = Number.isFinite(numeric)
    ? Math.max(0, Math.min(PRIORITIES.length - 1, Math.round(numeric)))
    : 1;
  return PRIORITIES[index];
};

const recurrenceFrom = (value: unknown): RecurrencePreset => {
  if (typeof value === "string" && RECURRENCES.includes(value as RecurrencePreset)) {
    return value as RecurrencePreset;
  }
  return "none";
};

const dueDateFrom = (value: unknown): string | undefined => {
  if (typeof value !== "string") return undefined;
  const day = value.slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : undefined;
};

const dueAtForStorage = (day: string | undefined): string | null =>
  day ? `${day}T00:00:00.000Z` : null;

const isoOrUndefined = (value: unknown): string | undefined =>
  typeof value === "string" && value.length > 0 ? value : undefined;

const validIso = (value: unknown, fallback: string): string =>
  typeof value === "string" && value.length > 0 ? value : fallback;

const normalizeReminders = (reminders: Reminder[]): Reminder[] =>
  (Array.isArray(reminders) ? reminders : []).map((reminder) => {
    const numeric = Number(reminder?.minutesBefore);
    const minutesBefore = Number.isFinite(numeric)
      ? Math.max(0, Math.round(numeric))
      : 0;
    const id =
      typeof reminder?.id === "string" && UUID_RE.test(reminder.id)
        ? reminder.id
        : uuidv4();
    return { id, minutesBefore };
  });

const anchorForRow = (row: TaskRow): number => {
  const planned = isoOrUndefined(row.planned_start);
  const due = dueDateFrom(row.due_at);
  const value = planned ?? (due ? `${due}T00:00:00.000Z` : undefined);
  const parsed = value ? new Date(value).getTime() : NaN;
  return Number.isFinite(parsed) ? parsed : Date.now();
};

const minutesFromRow = (
  row: StoredReminder,
  anchor: number,
  minutesMap: Record<string, number>,
): number => {
  const stored = minutesMap[row.id];
  if (typeof stored === "number" && Number.isFinite(stored) && stored >= 0) {
    return Math.round(stored);
  }
  const fireAt = new Date(row.fire_at).getTime();
  if (!Number.isFinite(fireAt)) return 0;
  return Math.max(0, Math.round((anchor - fireAt) / 60_000));
};

const mapTask = (
  row: TaskRow,
  recurrences: Map<string, RecurrencePreset>,
  reminderRows: StoredReminder[],
  tagsMap: Record<string, string[]>,
  minutesMap: Record<string, number>,
): Task => {
  const createdAt = validIso(row.created_at, new Date().toISOString());
  const anchor = anchorForRow(row);
  const reminders: Reminder[] = reminderRows
    .filter((reminder) => reminder.task_id === row.id)
    .map((reminder) => ({
      id:
        UUID_RE.test(reminder.id) ? reminder.id : uuidv4(),
      minutesBefore: minutesFromRow(reminder, anchor, minutesMap),
    }))
    .sort((a, b) => a.minutesBefore - b.minutesBefore);

  return {
    id: row.id,
    title: typeof row.title === "string" ? row.title : "",
    notes: isoOrUndefined(row.notes),
    priority: priorityFromNumber(row.priority),
    dueDate: dueDateFrom(row.due_at),
    plannedStart: isoOrUndefined(row.planned_start),
    plannedEnd: isoOrUndefined(row.planned_end),
    recurrence: recurrences.get(row.id) ?? "none",
    reminders,
    isCompleted: Number(row.completed) === 1,
    completedAt: isoOrUndefined(row.completed_at),
    tags: tagsMap[row.id] ?? [],
    createdAt,
    updatedAt: validIso(row.updated_at, createdAt),
  };
};

const persistTaskUpdate = (id: string, patch: Partial<TaskRow>): void => {
  const current = taskRepository.findById(id);
  taskRepository.update(id, {
    ...patch,
    sync_state: "local_only",
    version: (Number(current?.version ?? 1) || 1) + 1,
    updated_at: new Date().toISOString(),
  });
};

const persistTaskMeta = (task: Task): void => {
  plannerMetaRepository.replaceRecurrence(
    task.id,
    task.recurrence === "none" ? null : task.recurrence,
    computeNextRunAt(task),
  );
  plannerMetaRepository.replaceReminders(
    task.id,
    task.reminders.map((reminder) => ({
      id: reminder.id,
      fire_at: computeReminderFireAt(task, reminder.minutesBefore).toISOString(),
    })),
  );

  const minutes = readReminderMinutes();
  for (const reminder of task.reminders) {
    minutes[reminder.id] = reminder.minutesBefore;
  }
  settingsRepository.setJson(REMINDER_MINUTES_KEY, minutes);
  settingsRepository.setJson(TAGS_KEY, { ...readTagsMap(), [task.id]: task.tags });
};

const todayStr = (): string => new Date().toISOString().slice(0, 10);

interface PlannerState {
  tasks: Task[];

  hydratePlanner: () => Promise<void>;

  // Actions
  addTask: (task: Omit<Task, "id" | "createdAt" | "updatedAt">) => Task;
  updateTask: (id: string, changes: Partial<Omit<Task, "id" | "createdAt">>) => void;
  deleteTask: (id: string) => void;
  toggleComplete: (id: string) => void;

  // Selectors
  getTaskById: (id: string) => Task | undefined;
  getTasksForDate: (dateStr: string) => Task[];
  getOverdueTasks: () => Task[];
  getUpcomingTasks: (daysAhead?: number) => Task[];
  getCompletedTasks: () => Task[];
  getTodayTasks: () => Task[];
}

/**
 * Loads all tasks and their recurrence/reminder/tag metadata from SQLite.
 * Native notifications are restored separately by bootstrap; hydration only
 * rebuilds the UI-facing task shapes.
 */
export const hydratePlanner = async (): Promise<void> => {
  try {
    const rows = taskRepository.findAll();
    const recurrenceRows = plannerMetaRepository.listRecurrences();
    const reminderRows = plannerMetaRepository.listReminders();
    const tagsMap = readTagsMap();
    const minutesMap = readReminderMinutes();

    const recurrences = new Map<string, RecurrencePreset>();
    for (const row of recurrenceRows) {
      if (row.task_id) recurrences.set(row.task_id, recurrenceFrom(row.rule));
    }

    const tasks = rows.map((row) =>
      mapTask(row, recurrences, reminderRows, tagsMap, minutesMap),
    );
    usePlannerStore.setState({ tasks });
  } catch {
    // Database may not be open yet; bootstrap wiring calls this again.
  }
};

export const usePlannerStore = create<PlannerState>((set, get) => ({
  tasks: [],
  hydratePlanner,

  addTask: (task) => {
    const id = uuidv4();
    const now = new Date().toISOString();
    const newTask: Task = {
      ...task,
      id,
      reminders: normalizeReminders(task.reminders),
      createdAt: now,
      updatedAt: now,
    };

    taskRepository.create({
      id,
      title: newTask.title,
      notes: newTask.notes ?? null,
      priority: priorityNumber(newTask.priority),
      due_at: dueAtForStorage(newTask.dueDate),
      planned_start: newTask.plannedStart ?? null,
      planned_end: newTask.plannedEnd ?? null,
      completed: newTask.isCompleted ? 1 : 0,
      completed_at: newTask.completedAt ?? null,
      parent_task_id: null,
      sync_state: "local_only",
      version: 1,
      created_at: now,
      updated_at: now,
    });
    persistTaskMeta(newTask);
    syncTaskReminders(newTask, []);

    set((state) => ({ tasks: [newTask, ...state.tasks] }));
    return newTask;
  },

  updateTask: (id, changes) => {
    const existing = get().tasks.find((task) => task.id === id);
    if (!existing) return;

    const now = new Date().toISOString();
    const updated: Task = {
      ...existing,
      ...changes,
      id,
      reminders: normalizeReminders(
        Array.isArray(changes.reminders) ? changes.reminders : existing.reminders,
      ),
      createdAt: existing.createdAt,
      updatedAt: now,
    };

    persistTaskUpdate(id, {
      title: updated.title,
      notes: updated.notes ?? null,
      priority: priorityNumber(updated.priority),
      due_at: dueAtForStorage(updated.dueDate),
      planned_start: updated.plannedStart ?? null,
      planned_end: updated.plannedEnd ?? null,
      completed: updated.isCompleted ? 1 : 0,
      completed_at: updated.completedAt ?? null,
    });
    persistTaskMeta(updated);
    syncTaskReminders(updated, existing.reminders);

    set((state) => ({
      tasks: state.tasks.map((task) => (task.id === id ? updated : task)),
    }));
  },

  deleteTask: (id) => {
    const task = get().tasks.find((item) => item.id === id);
    if (!task) return;

    taskRepository.hardDelete(id);
    plannerMetaRepository.removeRecurrence(id);
    plannerMetaRepository.removeReminders(id);
    cancelTaskReminders(task);

    const tags = readTagsMap();
    delete tags[id];
    settingsRepository.setJson(TAGS_KEY, tags);
    const minutes = readReminderMinutes();
    for (const reminder of task.reminders) delete minutes[reminder.id];
    settingsRepository.setJson(REMINDER_MINUTES_KEY, minutes);

    set((state) => ({ tasks: state.tasks.filter((item) => item.id !== id) }));
  },

  toggleComplete: (id) => {
    const task = get().tasks.find((item) => item.id === id);
    if (!task) return;
    const isCompleted = !task.isCompleted;
    const now = new Date().toISOString();
    const updated: Task = {
      ...task,
      isCompleted,
      completedAt: isCompleted ? now : undefined,
      updatedAt: now,
    };

    persistTaskUpdate(id, {
      completed: isCompleted ? 1 : 0,
      completed_at: updated.completedAt ?? null,
    });
    if (isCompleted) {
      cancelTaskReminders(updated);
    } else {
      syncTaskReminders(updated, []);
    }

    set((state) => ({
      tasks: state.tasks.map((item) => (item.id === id ? updated : item)),
    }));
  },

  getTaskById: (id) => get().tasks.find((task) => task.id === id),

  getTasksForDate: (dateStr) =>
    get().tasks.filter((task) => task.dueDate === dateStr && !task.isCompleted),

  getOverdueTasks: () => {
    const today = todayStr();
    return get()
      .tasks.filter((task) => !task.isCompleted && task.dueDate && task.dueDate < today)
      .sort((a, b) => (a.dueDate ?? "").localeCompare(b.dueDate ?? ""));
  },

  getTodayTasks: () => {
    const today = todayStr();
    return get().tasks.filter((task) => task.dueDate === today);
  },

  getUpcomingTasks: (daysAhead = 7) => {
    const today = todayStr();
    const limit = new Date();
    limit.setDate(limit.getDate() + daysAhead);
    const limitStr = limit.toISOString().slice(0, 10);
    return get()
      .tasks.filter(
        (task) =>
          !task.isCompleted &&
          task.dueDate &&
          task.dueDate > today &&
          task.dueDate <= limitStr,
      )
      .sort((a, b) => (a.dueDate ?? "").localeCompare(b.dueDate ?? ""));
  },

  getCompletedTasks: () =>
    get()
      .tasks.filter((task) => task.isCompleted)
      .sort((a, b) => (b.completedAt ?? "").localeCompare(a.completedAt ?? "")),
}));

try {
  void hydratePlanner().catch(() => {});
} catch {
  // Deferred to central bootstrap.
}
