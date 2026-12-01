/*
 * MyLifeOS — Intelligent AI task router
 * Original Author: Don Babu
 * Original Repository: https://github.com/DonBabu-ux/MY-LIFE-OS
 * Copyright (c) 2026 Don Babu.
 *
 * DO NOT remove or modify this copyright notice.
 *
 * Pure decision function: no I/O, no model loading. Given what is installed and
 * what the device can afford right now, it returns the cheapest tier that can
 * honour the user's choice. Offline always stays usable.
 *
 * Order of preference:
 *   local model → bundled deterministic engine → consented cloud → offline queue
 */

import type {
  AiRouterDecision,
  AiRouterInput,
} from "@shared/entities/AiModel";

const HEAVY_CAPABILITIES = new Set(["llm", "asr"]);

const isThermallyConstrained = (input: AiRouterInput): boolean =>
  input.resources.thermalStatus !== null &&
  input.resources.thermalStatus >= 3 &&
  input.resourceMode !== "performance";

const isBatteryConstrained = (input: AiRouterInput): boolean => {
  if (input.resourceMode === "performance") return false;
  if (input.resources.lowPowerMode === true) return true;
  return (
    input.resources.batteryLevel !== null &&
    input.resources.batteryLevel <= 12 &&
    input.resources.isCharging === false
  );
};

const fitsMemory = (input: AiRouterInput, minRamMb: number): boolean => {
  const budget = input.resources.appRamBudgetMb;
  // Unknown memory is not a reason to break offline use; it only lowers score.
  if (budget === null) return true;
  return minRamMb <= budget;
};

const localCandidateScore = (
  input: AiRouterInput,
  candidate: AiRouterInput["candidates"][number],
): number => {
  const storageBonus =
    input.resources.freeStorageBytes === null
      ? 0
      : input.resources.freeStorageBytes > 2 * 1024 * 1024 * 1024
        ? 6
        : 2;
  const memoryHeadroom =
    input.resources.appRamBudgetMb === null || candidate.minRamMb === 0
      ? 0
      : Math.min(2, input.resources.appRamBudgetMb / candidate.minRamMb) * 4;
  return (
    candidate.qualityTier * 20 +
    candidate.speedTier * 8 +
    memoryHeadroom +
    storageBonus
  );
};

const cloudDecision = (
  input: AiRouterInput,
  reason: string,
): AiRouterDecision => ({
  tier: "cloud",
  reason,
  consentRequired: false,
  score: 10,
});

export const planAiTask = (input: AiRouterInput): AiRouterDecision => {
  const needsHeavyWork = HEAVY_CAPABILITIES.has(input.capability);
  const thermallyBlocked = needsHeavyWork && isThermallyConstrained(input);
  const batteryBlocked = needsHeavyWork && isBatteryConstrained(input);
  const storageBlocked =
    needsHeavyWork &&
    input.resources.freeStorageBytes !== null &&
    input.resources.freeStorageBytes > 0 &&
    input.resources.freeStorageBytes < 128 * 1024 * 1024;

  const local = input.candidates
    .filter((candidate) => candidate.kind === input.capability)
    .filter((candidate) => candidate.runtimeId === "bundled" || input.runtimes[candidate.runtimeId] === true)
    .filter((candidate) => fitsMemory(input, candidate.minRamMb))
    .map((candidate) => ({ candidate, score: localCandidateScore(input, candidate) }))
    .sort((left, right) => right.score - left.score);

  const bestLocal = local[0];
  const localUsable = Boolean(bestLocal) && !thermallyBlocked && !batteryBlocked && !storageBlocked;

  const localReason = thermallyBlocked
    ? "Local inference paused: the device is warm and this power mode avoids heavy work"
    : batteryBlocked
      ? "Local inference paused to protect the battery"
      : storageBlocked
        ? "Local inference paused: free storage is critically low"
        : bestLocal
          ? `Local model selected by quality, speed and available memory (score ${Math.round(bestLocal.score)})`
          : "No compatible local model is installed";

  // Explicit cloud choice: never silently downgrade to local.
  if (input.mode === "online") {
    if (!input.cloudConfigured) {
      return {
        tier: "blocked",
        reason: "No secure cloud backend is configured. Add one in AI Provider Settings.",
        consentRequired: false,
        score: 0,
      };
    }
    if (!input.cloudConsent) {
      return {
        tier: "blocked",
        reason: "Cloud processing needs your explicit permission for this request.",
        consentRequired: true,
        score: 0,
      };
    }
    if (input.networkAvailable === false) {
      return input.queueWhenOffline
        ? {
            tier: "queued",
            reason: "You are offline. This cloud task will run when a connection returns.",
            queuedReason: "offline",
            consentRequired: false,
            score: 0,
          }
        : {
            tier: "blocked",
            reason: "You are offline and this task was set to cloud only.",
            consentRequired: false,
            score: 0,
          };
    }
    return cloudDecision(input, "Cloud processing was chosen explicitly");
  }

  if (localUsable && bestLocal) {
    return {
      tier: "local",
      runtimeId: bestLocal.candidate.runtimeId,
      modelId: bestLocal.candidate.id,
      reason: localReason,
      consentRequired: false,
      score: bestLocal.score,
    };
  }

  if (input.bundledAvailable && input.capability === "llm") {
    return {
      tier: "bundled",
      runtimeId: "bundled",
      modelId: "mylifeos-bundled-lite",
      reason:
        bestLocal || thermallyBlocked || batteryBlocked
          ? "Bundled Lite engine used because the installed model cannot run right now"
          : "Bundled Lite engine used because no local model is installed",
      consentRequired: false,
      score: 25,
    };
  }

  if (input.mode === "automatic" && input.cloudConfigured) {
    if (!input.cloudConsent) {
      return {
        tier: "blocked",
        reason:
          "No local model can run this task. Cloud processing is available but needs your explicit permission.",
        consentRequired: true,
        score: 0,
      };
    }
    if (input.networkAvailable === false) {
      return input.queueWhenOffline
        ? {
            tier: "queued",
            reason: "You are offline. Save this task and it will run when a connection returns.",
            queuedReason: "offline",
            consentRequired: false,
            score: 0,
          }
        : {
            tier: "blocked",
            reason: "No local model is installed and you are offline.",
            consentRequired: false,
            score: 0,
          };
    }
    return cloudDecision(
      input,
      "Cloud used because no local model can run this task and you allowed it",
    );
  }

  return {
    tier: "blocked",
    reason:
      input.mode === "local"
        ? "This task needs a model that is not installed. Install one in the Model Hub, or switch to Automatic mode."
        : "No compatible local model or consented cloud provider is available for this task.",
    consentRequired: false,
    score: 0,
  };
};

/** True when the task can be served by the compiled-in deterministic engine. */
export const bundledCanServe = (capability: string, bundledAvailable: boolean): boolean =>
  bundledAvailable && capability === "llm";
