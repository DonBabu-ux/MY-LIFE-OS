/*
 * MyLifeOS — AI performance and battery policy
 * Original Author: Don Babu
 * Original Repository: https://github.com/DonBabu-ux/MY-LIFE-OS
 * Copyright (c) 2026 Don Babu.
 *
 * DO NOT remove or modify this copyright notice.
 */

import { AppState, type AppStateStatus } from "react-native";
import { getAiDeviceStatus } from "./nativeBridge";
import { AiUnavailableError } from "./types";

export type AiWorkKind = "llm" | "asr" | "pdf";

const MIN_FREE_BYTES: Record<AiWorkKind, number> = {
  llm: 3 * 1024 * 1024 * 1024,
  asr: 256 * 1024 * 1024,
  pdf: 32 * 1024 * 1024,
};

/** Android thermal status values at or above this level should defer inference. */
const THERMAL_DEFER_THRESHOLD = 3;
const LOW_BATTERY_PERCENT = 12;
const FOREGROUND_WAIT_TIMEOUT_MS = 30 * 60 * 1000;

export interface AiWorkConditions {
  availableBytes: number | null;
  batteryLevel: number | null;
  isCharging: boolean | null;
  lowPowerMode: boolean | null;
  thermalStatus: number | null;
  appState: AppStateStatus | null;
}

const isForeground = (): boolean => {
  const state = AppState.currentState;
  return !state || state === "unknown" || state === "active";
};

/**
 * Waits for the app to return to the foreground before a heavy AI task begins.
 * This is a deferral mechanism only: it does not start background inference.
 */
export const waitForForeground = (
  signal?: { cancelled: boolean },
  timeoutMs = FOREGROUND_WAIT_TIMEOUT_MS,
): Promise<void> =>
  new Promise((resolve, reject) => {
    if (isForeground()) {
      resolve();
      return;
    }

    let subscription: { remove: () => void } | null = null;
    const started = Date.now();
    const cleanup = (): void => {
      subscription?.remove();
      subscription = null;
      clearInterval(timer);
    };
    const fail = (error: AiUnavailableError): void => {
      cleanup();
      reject(error);
    };

    const timer = setInterval(() => {
      if (signal?.cancelled) {
        fail(new AiUnavailableError("model", "Task was cancelled"));
        return;
      }
      if (isForeground()) {
        cleanup();
        resolve();
        return;
      }
      if (Date.now() - started >= timeoutMs) {
        fail(new AiUnavailableError("model", "AI work was deferred while the app was in the background"));
      }
    }, 500);

    subscription = AppState.addEventListener("change", () => {
      if (signal?.cancelled) {
        fail(new AiUnavailableError("model", "Task was cancelled"));
        return;
      }
      if (isForeground()) {
        cleanup();
        resolve();
      }
    });
  });

/**
 * Blocks expensive work when storage, heat or battery conditions cannot support
 * it. Missing readings remain unknown and never disable offline functionality.
 */
export const assertAiWorkAllowed = async (kind: AiWorkKind): Promise<AiWorkConditions> => {
  const status = await getAiDeviceStatus();
  const conditions: AiWorkConditions = {
    availableBytes: status.availableBytes,
    batteryLevel: status.batteryLevel,
    isCharging: status.isCharging,
    lowPowerMode: status.lowPowerMode,
    thermalStatus: status.thermalStatus,
    appState: AppState.currentState,
  };

  if (
    conditions.availableBytes !== null &&
    conditions.availableBytes > 0 &&
    conditions.availableBytes < MIN_FREE_BYTES[kind]
  ) {
    throw new AiUnavailableError(
      "model",
      "Free storage is too low for this AI task. Delete an unused model or file and try again.",
    );
  }
  if (conditions.thermalStatus !== null && conditions.thermalStatus >= THERMAL_DEFER_THRESHOLD) {
    throw new AiUnavailableError("model", "The device is too warm for on-device AI right now.");
  }
  if (conditions.lowPowerMode === true) {
    throw new AiUnavailableError("model", "Battery saver is on. Turn it off to run on-device AI.");
  }
  if (
    conditions.batteryLevel !== null &&
    conditions.batteryLevel >= 0 &&
    conditions.batteryLevel <= LOW_BATTERY_PERCENT &&
    conditions.isCharging === false
  ) {
    throw new AiUnavailableError("model", "Battery is too low for on-device AI. Connect a charger and try again.");
  }
  return conditions;
};
