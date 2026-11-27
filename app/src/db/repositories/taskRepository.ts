import { getDb } from '../client';
import { BaseRepository } from './BaseRepository';
import type { TaskRow } from '../types';

export class TaskRepository extends BaseRepository<TaskRow> {
  constructor() {
    super('tasks', { softDelete: false });
  }

  findOpen(): TaskRow[] {
    const result = getDb().executeSync(
      `SELECT * FROM tasks
       WHERE completed = 0
       ORDER BY CASE WHEN due_at IS NULL THEN 1 ELSE 0 END, due_at ASC`,
    );
    return (result.rows ?? []) as unknown as TaskRow[];
  }

  findOverdue(nowIso: string): TaskRow[] {
    const result = getDb().executeSync(
      `SELECT * FROM tasks
       WHERE completed = 0 AND due_at IS NOT NULL AND due_at < ?
       ORDER BY due_at ASC`,
      [nowIso],
    );
    return (result.rows ?? []) as unknown as TaskRow[];
  }

  findForDay(day: string): TaskRow[] {
    const result = getDb().executeSync(
      `SELECT * FROM tasks
       WHERE (
         substr(due_at, 1, 10) = ? OR
         substr(planned_start, 1, 10) = ? OR
         substr(planned_end, 1, 10) = ?
       )
       ORDER BY CASE WHEN planned_start IS NULL THEN 1 ELSE 0 END, planned_start ASC`,
      [day, day, day],
    );
    return (result.rows ?? []) as unknown as TaskRow[];
  }

  findNext(): TaskRow | null {
    const result = getDb().executeSync(
      `SELECT * FROM tasks
       WHERE completed = 0
       ORDER BY CASE WHEN due_at IS NULL THEN 1 ELSE 0 END, due_at ASC
       LIMIT 1`,
    );
    return ((result.rows?.[0] ?? null) as unknown as TaskRow) ?? null;
  }

  countForDay(day: string): { total: number; completed: number } {
    const result = getDb().executeSync(
      `SELECT COUNT(*) AS total,
              COALESCE(SUM(CASE WHEN completed = 1 THEN 1 ELSE 0 END), 0) AS completed
       FROM tasks
       WHERE (
         substr(due_at, 1, 10) = ? OR
         substr(planned_start, 1, 10) = ? OR
         substr(planned_end, 1, 10) = ?
       )`,
      [day, day, day],
    );
    const row = (result.rows?.[0] ?? {}) as Record<string, number>;
    return {
      total: Number(row.total ?? 0),
      completed: Number(row.completed ?? 0),
    };
  }
}

export const taskRepository = new TaskRepository();
