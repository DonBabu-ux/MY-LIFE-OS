/*
 * MyLifeOS — AI metadata initialization
 * Original Author: Don Babu
 * Original Repository: https://github.com/DonBabu-ux/MY-LIFE-OS
 * Copyright (c) 2026 Don Babu.
 *
 * DO NOT remove or modify this copyright notice.
 */

import {
  recoverInterruptedRecordings,
} from "../services/ai/orchestrator";
import { seedKnownModels } from "../services/ai/modelManager";

/**
 * Seeds model metadata without downloading anything and rebuilds recording
 * state from durable native files. This runs only after SQLite is connected.
 */
export const initAi = async (): Promise<void> => {
  seedKnownModels();
  await recoverInterruptedRecordings();
};
