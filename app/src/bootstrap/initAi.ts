/*
 * MyLifeOS — AI metadata initialization
 * Original Author: Don Babu
 * Original Repository: https://github.com/DonBabu-ux/MY-LIFE-OS
 * Copyright (c) 2026 Don Babu.
 *
 * DO NOT remove or modify this copyright notice.
 */

import { AppState, type AppStateStatus } from "react-native";
import {
  recoverInterruptedRecordings,
  unloadLanguageModel,
  runTextTask,
} from "../services/ai/orchestrator";
import { seedKnownModels } from "../services/ai/modelManager";
import { seedModelHub } from "../services/ai/modelHubService";
import { processAiTaskQueue } from "../services/ai/aiTaskQueue";
import { getResourceMode, idleUnloadMs } from "../services/ai/resourceManager";

let queueRunning = false;
let unloadTimer: ReturnType<typeof setTimeout> | null = null;
let lifecycleRegistered = false;

/**
 * Drains the durable queue. It runs one small batch at a time and never throws
 * into the bootstrap path; a task that still cannot run stays queued with its
 * original input intact.
 */
const drainQueue = async (): Promise<void> => {
  if (queueRunning) return;
  queueRunning = true;
  try {
    await processAiTaskQueue(async (job) => {
      const result = await runTextTask(job.kind, job.input, {
        mode: job.mode,
        sourceKind: "ai_queue",
        sourceId: job.inputRef,
      });
      return { outputRef: result.savedRef };
    }, { maxTasks: 3 });
  } catch {
    // Queue failures are recorded per task; startup must never fail here.
  } finally {
    queueRunning = false;
  }
};

/**
 * Releases a loaded model after it has been idle, and retries queued work when
 * the app returns to the foreground. Inference itself is never started from the
 * background; it waits for a real foreground session.
 */
const registerLifecycle = (): void => {
  if (lifecycleRegistered) return;
  lifecycleRegistered = true;
  AppState.addEventListener("change", (state: AppStateStatus) => {
    if (state === "background" || state === "inactive") {
      if (unloadTimer) clearTimeout(unloadTimer);
      unloadTimer = setTimeout(() => {
        void unloadLanguageModel().catch(() => undefined);
      }, idleUnloadMs(getResourceMode()));
      return;
    }
    if (unloadTimer) {
      clearTimeout(unloadTimer);
      unloadTimer = null;
    }
    if (state === "active") {
      void drainQueue();
    }
  });
};

/**
 * Seeds model metadata without downloading anything, rebuilds recording state
 * from durable native files, and resumes queued AI work. Runs only after SQLite
 * is connected.
 */
export const initAi = async (): Promise<void> => {
  try {
    seedKnownModels();
  } catch (error) {
    console.warn("[MyLifeOS] AI model seed failed:", error instanceof Error ? error.message : String(error));
  }
  try {
    seedModelHub();
  } catch (error) {
    console.warn("[MyLifeOS] AI model hub seed skipped:", error instanceof Error ? error.message : String(error));
  }
  registerLifecycle();
  try {
    await recoverInterruptedRecordings();
  } catch (error) {
    console.warn("[MyLifeOS] recording recovery skipped:", error instanceof Error ? error.message : String(error));
  }
  void drainQueue();
};
