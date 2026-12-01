/*
 * MyLifeOS — AI resource policy
 * Original Author: Don Babu
 * Original Repository: https://github.com/DonBabu-ux/MY-LIFE-OS
 * Copyright (c) 2026 Don Babu.
 *
 * DO NOT remove or modify this copyright notice.
 *
 * Advertised RAM is never treated as available RAM. The app uses a conservative
 * budget derived from total memory, subtracts memory already used by the
 * process where the platform reports it, and refuses a model that cannot fit.
 */

import DeviceInfo from "react-native-device-info";
import type {
  AiCompatibilityIssue,
  AiCompatibilityResult,
  AiModelDescriptor,
  AiResourceMode,
  AiResourceSnapshot,
} from "@shared/entities/AiModel";
import { getAiDeviceStatus } from "./nativeBridge";
import { modelPreferenceRepository } from "../../db/repositories/aiRepositories";

/** Room kept free so a download or SQLite write cannot fill the device. */
export const STORAGE_RESERVE_BYTES = 512 * 1024 * 1024;
export const DEFAULT_LARGE_DOWNLOAD_MB = 1024;

const RAM_BUDGET_FACTOR: Record<AiResourceMode, number> = {
  battery_saver: 0.32,
  balanced: 0.45,
  performance: 0.55,
};

const THERMAL_DEFER_THRESHOLD = 3;
const LOW_BATTERY_PERCENT = 12;

export const getResourceMode = (): AiResourceMode => {
  const stored = modelPreferenceRepository.get("resource_mode", "balanced");
  return stored === "battery_saver" || stored === "performance" ? stored : "balanced";
};

export const setResourceMode = (mode: AiResourceMode): void => {
  modelPreferenceRepository.set("resource_mode", mode);
};

export const getLargeDownloadThresholdMb = (): number => {
  const stored = Number(modelPreferenceRepository.get("large_download_threshold_mb", String(DEFAULT_LARGE_DOWNLOAD_MB)));
  return Number.isFinite(stored) && stored >= 100 ? stored : DEFAULT_LARGE_DOWNLOAD_MB;
};

export const setLargeDownloadThresholdMb = (megabytes: number): void => {
  const clamped = Math.max(100, Math.min(20_000, Math.round(megabytes)));
  modelPreferenceRepository.set("large_download_threshold_mb", String(clamped));
};

const safeNumber = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value) ? value : null;

/**
 * Reads a live snapshot. Missing readings stay `null`; they never disable
 * offline features, they only make the router more conservative.
 */
export const getResourceSnapshot = async (
  mode: AiResourceMode = getResourceMode(),
): Promise<AiResourceSnapshot> => {
  const status = await getAiDeviceStatus();

  let totalRamMb: number | null = null;
  let usedRamMb: number | null = null;
  try {
    const total = await DeviceInfo.getTotalMemory();
    totalRamMb = Number.isFinite(total) && total > 0 ? Math.round(total / (1024 * 1024)) : null;
  } catch {
    totalRamMb = null;
  }
  try {
    const used = await DeviceInfo.getUsedMemory();
    usedRamMb = Number.isFinite(used) && used > 0 ? Math.round(used / (1024 * 1024)) : null;
  } catch {
    usedRamMb = null;
  }

  const advertisedBudget = totalRamMb === null ? null : Math.round(totalRamMb * RAM_BUDGET_FACTOR[mode]);
  const freeAfterProcess =
    advertisedBudget !== null && usedRamMb !== null
      ? Math.max(0, advertisedBudget - usedRamMb)
      : advertisedBudget;

  return {
    totalRamMb,
    appRamBudgetMb: freeAfterProcess,
    freeStorageBytes: safeNumber(status.availableBytes),
    batteryLevel: safeNumber(status.batteryLevel),
    isCharging: typeof status.isCharging === "boolean" ? status.isCharging : null,
    lowPowerMode: typeof status.lowPowerMode === "boolean" ? status.lowPowerMode : null,
    thermalStatus: safeNumber(status.thermalStatus),
    cpuLoadPercent: null,
  };
};

export const isThermallyConstrained = (snapshot: AiResourceSnapshot): boolean =>
  snapshot.thermalStatus !== null && snapshot.thermalStatus >= THERMAL_DEFER_THRESHOLD;

export const isBatteryConstrained = (
  snapshot: AiResourceSnapshot,
  mode: AiResourceMode,
): boolean => {
  if (snapshot.lowPowerMode === true && mode !== "performance") return true;
  if (
    mode !== "performance" &&
    snapshot.batteryLevel !== null &&
    snapshot.batteryLevel <= LOW_BATTERY_PERCENT &&
    snapshot.isCharging === false
  ) {
    return true;
  }
  return false;
};

export interface CompatibilityContext {
  runtimeAvailable: boolean;
  freeStorageBytes: number | null;
  snapshot: AiResourceSnapshot;
  mode: AiResourceMode;
  /** Android ABI list reported by the build; null means unknown. */
  supportedAbis?: string[] | null;
  /** Download size of an installed model is not part of the storage check. */
  checkDownloadSpace?: boolean;
}

/**
 * Explains every reason a model cannot run now. An empty issue list means the
 * router may use it. Reasons are safe to show in the UI and contain no PII.
 */
export const checkCompatibility = (
  entry: AiModelDescriptor,
  context: CompatibilityContext,
): AiCompatibilityResult => {
  const issues: AiCompatibilityIssue[] = [];
  const reasons: string[] = [];

  if (!context.runtimeAvailable) {
    issues.push("runtime-unavailable");
    reasons.push(`${entry.runtimeId} is not included in this build`);
  }
  if (entry.format === "builtin" && !entry.bundled) {
    issues.push("unsupported-format");
    reasons.push("This build cannot load that model format");
  }
  if (
    context.supportedAbis &&
    context.supportedAbis.length > 0 &&
    !context.supportedAbis.some((abi) => abi === "arm64-v8a" || abi === "x86_64")
  ) {
    issues.push("unsupported-abi");
    reasons.push("This device ABI is not supported by the packaged runtime");
  }
  if (
    context.snapshot.appRamBudgetMb !== null &&
    entry.minRamMb > 0 &&
    entry.minRamMb > context.snapshot.appRamBudgetMb
  ) {
    issues.push("insufficient-ram");
    reasons.push(`Needs about ${entry.minRamMb} MB RAM; the safe app budget is ${context.snapshot.appRamBudgetMb} MB`);
  }
  if (context.checkDownloadSpace !== false && entry.sizeBytes > 0) {
    const free = context.freeStorageBytes;
    if (free !== null && free > 0 && entry.sizeBytes + STORAGE_RESERVE_BYTES > free) {
      issues.push("insufficient-storage");
      reasons.push("Not enough free storage for the download plus the safety reserve");
    }
  }
  if (isThermallyConstrained(context.snapshot) && context.mode !== "performance") {
    issues.push("device-too-warm");
    reasons.push("The device is warm; heavy inference is paused in this power mode");
  }
  if (isBatteryConstrained(context.snapshot, context.mode)) {
    issues.push("battery-too-low");
    reasons.push("Battery is low or battery saver is on");
  }

  return { compatible: issues.length === 0, issues, reasons };
};

/** Idle timeout before a loaded LLM is released, by power mode. */
export const idleUnloadMs = (mode: AiResourceMode): number => {
  if (mode === "battery_saver") return 60_000;
  if (mode === "performance") return 15 * 60_000;
  return 5 * 60_000;
};

export const formatStorage = (bytes: number | null): string => {
  if (bytes === null || bytes <= 0) return "Unknown";
  const units = ["B", "KB", "MB", "GB", "TB"];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value.toFixed(unit === 0 ? 0 : 1)} ${units[unit]}`;
};
