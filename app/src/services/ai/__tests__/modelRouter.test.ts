/*
 * MyLifeOS — Model router tests
 * Copyright (c) 2026 Don Babu. DO NOT remove or modify this notice.
 */

import { planAiTask } from "../modelRouter";

const base = () => ({
  task: "summarizer" as const,
  capability: "llm" as const,
  mode: "local" as const,
  candidates: [],
  runtimes: { bundled: true },
  resources: {
    totalRamMb: 8192,
    appRamBudgetMb: 4096,
    freeStorageBytes: 20 * 1024 * 1024 * 1024,
    batteryLevel: 80,
    isCharging: false,
    lowPowerMode: false,
    thermalStatus: 0,
    cpuLoadPercent: null,
  },
  resourceMode: "balanced" as const,
  networkAvailable: null,
  cloudConfigured: false,
  cloudConsent: false,
  bundledAvailable: true,
  queueWhenOffline: false,
  taskNeedsModel: false,
});

describe("modelRouter", () => {
  it("prefers an installed local model", () => {
    const decision = planAiTask({
      ...base(),
      candidates: [
        {
          id: "gemma-4-E2B-it-litertlm",
          runtimeId: "litert-lm",
          kind: "llm",
          minRamMb: 4096,
          qualityTier: 4,
          speedTier: 3,
          offlineCapable: true,
        },
      ],
      runtimes: { "litert-lm": true, bundled: true },
    });
    expect(decision.tier).toBe("local");
    expect(decision.modelId).toBe("gemma-4-E2B-it-litertlm");
  });

  it("falls back to bundled engine when no local model fits", () => {
    const decision = planAiTask({ ...base(), candidates: [] });
    expect(decision.tier).toBe("bundled");
    expect(decision.modelId).toBe("mylifeos-bundled-lite");
  });

  it("blocks cloud when consent is missing", () => {
    const decision = planAiTask({
      ...base(),
      mode: "automatic",
      bundledAvailable: false,
      cloudConfigured: true,
      cloudConsent: false,
      networkAvailable: true,
    });
    expect(decision.tier).toBe("blocked");
    expect(decision.consentRequired).toBe(true);
  });

  it("uses cloud in automatic mode only with consent", () => {
    const decision = planAiTask({
      ...base(),
      mode: "automatic",
      bundledAvailable: false,
      cloudConfigured: true,
      cloudConsent: true,
      networkAvailable: true,
    });
    expect(decision.tier).toBe("cloud");
  });

  it("queues offline cloud-eligible task when requested", () => {
    const decision = planAiTask({
      ...base(),
      mode: "automatic",
      bundledAvailable: false,
      cloudConfigured: true,
      cloudConsent: true,
      networkAvailable: false,
      queueWhenOffline: true,
    });
    expect(decision.tier).toBe("queued");
  });

  it("defers heavy local inference on hot/battery-constrained devices", () => {
    const decision = planAiTask({
      ...base(),
      candidates: [
        {
          id: "gemma-4-E2B-it-litertlm",
          runtimeId: "litert-lm",
          kind: "llm",
          minRamMb: 4096,
          qualityTier: 4,
          speedTier: 3,
          offlineCapable: true,
        },
      ],
      runtimes: { "litert-lm": true, bundled: true },
      resources: { ...base().resources, thermalStatus: 4 },
    });
    expect(decision.tier).toBe("bundled");
  });
});
