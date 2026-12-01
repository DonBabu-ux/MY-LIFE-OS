/*
 * MyLifeOS — Durable AI task queue
 * Original Author: Don Babu
 * Original Repository: https://github.com/DonBabu-ux/MY-LIFE-OS
 * Copyright (c) 2026 Don Babu.
 *
 * DO NOT remove or modify this copyright notice.
 *
 * Every queued task keeps its original input in the encrypted local database so
 * a restart, an offline period or a failed model never destroys the user's work.
 * The executor is injected, which keeps this module free of AI imports and
 * avoids circular dependencies.
 */

import type {
  AiQueuedTask,
  AiTaskId,
  AiTaskRunStatus,
} from "@shared/entities/AiModel";
import type { AiTaskKind } from "@shared/entities/AiIntelligence";
import {
  aiTaskRunRepository,
  aiExecutionEventRepository,
  type HubRow,
} from "../../db/repositories/aiModelHubRepositories";
import { uuidv4 } from "../../security/uuid";

export class AiTaskQueuedError extends Error {
  readonly taskRunId: string;

  constructor(taskRunId: string, message: string) {
    super(message);
    this.name = "AiTaskQueuedError";
    this.taskRunId = taskRunId;
  }
}

/** User-facing task family → concrete text task understood by the orchestrator. */
export const TASK_KIND_MAP: Partial<Record<AiTaskId, AiTaskKind>> = {
  writer: "write",
  humanizer: "humanize",
  summarizer: "summarize",
  grammar: "proofread",
  translator: "translate",
  document_summary: "document_analysis",
  pdf_assistant: "document_analysis",
  office_writer: "write",
  sheets_insights: "insights",
  slides_builder: "presentation",
  study_assistant: "study_notes",
  complex_reasoning: "explain",
};

export interface QueuedTaskJob {
  id: string;
  taskId: AiTaskId;
  kind: AiTaskKind;
  input: string;
  mode: "local" | "automatic" | "online";
  inputRef: string | null;
  attempt: number;
}

export type TaskExecutor = (job: QueuedTaskJob) => Promise<{ outputRef?: string | null }>;

const toTask = (row: HubRow): AiQueuedTask => ({
  id: String(row.id),
  task: String(row.task_id) as AiTaskId,
  status: String(row.status) as AiTaskRunStatus,
  modeRequested: String(row.mode_requested ?? "local"),
  inputRef: row.input_ref ? String(row.input_ref) : null,
  inputText: String(row.input_text ?? ""),
  attempts: Number(row.attempts ?? 0),
  maxAttempts: Number(row.max_attempts ?? 3),
  lastError: row.last_error ? String(row.last_error) : null,
  reason: row.reason ? String(row.reason) : null,
  createdAt: String(row.created_at),
  updatedAt: String(row.updated_at),
});

export const enqueueAiTask = (input: {
  task: AiTaskId;
  mode: "local" | "automatic" | "online";
  text: string;
  inputRef?: string | null;
  reason?: string;
  id?: string;
}): string => {
  if (!TASK_KIND_MAP[input.task]) {
    throw new Error("This task cannot be queued");
  }
  return aiTaskRunRepository.create({
    id: input.id ?? uuidv4(),
    task: input.task,
    capability: "llm",
    mode: input.mode,
    inputRef: input.inputRef ?? null,
    inputText: input.text,
    status: "queued",
    reason: input.reason ?? "Waiting for a local model or a connection",
  });
};

export const listAiTaskRuns = (limit = 30): AiQueuedTask[] =>
  aiTaskRunRepository.list(limit).map(toTask);

export const listPendingAiTasks = (limit = 20): AiQueuedTask[] =>
  aiTaskRunRepository.listFailed(limit).map(toTask);

export const getAiTaskRun = (id: string): AiQueuedTask | null => {
  const row = aiTaskRunRepository.get(id);
  return row ? toTask(row) : null;
};

export const cancelQueuedAiTask = (id: string): void => {
  aiTaskRunRepository.update(id, { status: "cancelled", completed_at: new Date().toISOString() });
};

export const retryAiTask = (
  id: string,
  overrides: { mode?: "local" | "automatic" | "online"; resetAttempts?: boolean } = {},
): void => {
  const row = aiTaskRunRepository.get(id);
  if (!row) throw new Error("That AI task no longer exists");
  aiTaskRunRepository.update(id, {
    status: "queued",
    last_error: null,
    attempts: overrides.resetAttempts ? 0 : Math.min(Number(row.attempts ?? 0), Number(row.max_attempts ?? 3) - 1),
    mode_requested: overrides.mode ?? row.mode_requested,
  });
};

export interface QueueRunSummary {
  processed: number;
  succeeded: number;
  failed: number;
  skipped: number;
}

/**
 * Processes queued text tasks once, sequentially. A task is retried across app
 * starts until it succeeds or reaches its attempt limit. Input is never deleted.
 */
export const processAiTaskQueue = async (
  executor: TaskExecutor,
  options: { maxTasks?: number } = {},
): Promise<QueueRunSummary> => {
  const rows = aiTaskRunRepository.listQueued(options.maxTasks ?? 5);
  const summary: QueueRunSummary = { processed: 0, succeeded: 0, failed: 0, skipped: 0 };

  for (const row of rows) {
    const taskId = String(row.task_id) as AiTaskId;
    const kind = TASK_KIND_MAP[taskId];
    if (!kind) {
      aiTaskRunRepository.update(String(row.id), {
        status: "failed",
        last_error: "Unsupported queued task",
      });
      summary.failed += 1;
      continue;
    }
    const attempt = Number(row.attempts ?? 0) + 1;
    aiTaskRunRepository.update(String(row.id), {
      status: "running",
      attempts: attempt,
      last_error: null,
    });
    summary.processed += 1;
    const startedAt = Date.now();
    try {
      const result = await executor({
        id: String(row.id),
        taskId,
        kind,
        input: String(row.input_text ?? ""),
        mode: (String(row.mode_requested ?? "local") as QueuedTaskJob["mode"]),
        inputRef: row.input_ref ? String(row.input_ref) : null,
        attempt,
      });
      aiTaskRunRepository.update(String(row.id), {
        status: "completed",
        output_ref: result.outputRef ?? null,
        completed_at: new Date().toISOString(),
      });
      aiExecutionEventRepository.create({
        taskRunId: String(row.id),
        attempt,
        tier: "local",
        status: "completed",
        durationMs: Date.now() - startedAt,
      });
      summary.succeeded += 1;
    } catch (error) {
      const messageText = error instanceof Error ? error.message : String(error);
      const maxAttempts = Number(row.max_attempts ?? 3);
      const exhausted = attempt >= maxAttempts;
      aiTaskRunRepository.update(String(row.id), {
        status: exhausted ? "failed" : "queued",
        last_error: messageText,
      });
      aiExecutionEventRepository.create({
        taskRunId: String(row.id),
        attempt,
        tier: "local",
        status: "failed",
        errorCode: exhausted ? "attempts_exhausted" : "retryable_error",
        durationMs: Date.now() - startedAt,
      });
      summary.failed += 1;
    }
  }

  summary.skipped = Math.max(0, aiTaskRunRepository.pendingCount() - summary.processed);
  return summary;
};

export const pendingAiTaskCount = (): number => aiTaskRunRepository.pendingCount();
