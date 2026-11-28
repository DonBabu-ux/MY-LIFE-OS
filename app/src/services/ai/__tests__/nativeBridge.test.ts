/*
 * MyLifeOS — Native bridge fallback tests
 * Copyright (c) 2026 Don Babu. DO NOT remove or modify this notice.
 */

jest.mock("react-native", () => ({
  NativeModules: {},
  DeviceEventEmitter: { addListener: jest.fn(() => ({ remove: jest.fn() })) },
}));

type BridgeModule = typeof import("../nativeBridge");

const loadBridge = (nativeModule?: Record<string, unknown>): {
  bridge: BridgeModule;
  rn: any;
} => {
  jest.resetModules();
  const rn = jest.requireMock("react-native");
  rn.NativeModules.AiModule = nativeModule;
  const bridge: BridgeModule = jest.requireActual("../nativeBridge");
  return { bridge, rn };
};

describe("native AI bridge fallbacks", () => {
  it("reports every capability unavailable when the native module is absent", async () => {
    const { bridge } = loadBridge();

    const capabilities = await bridge.getAiCapabilities();
    expect(capabilities.llm.available).toBe(false);
    expect(capabilities.asr.available).toBe(false);
    expect(capabilities.recorder.available).toBe(false);
    expect(capabilities.pdf.available).toBe(false);
    await expect(bridge.getAiStorageInfo()).rejects.toThrow("Native AI module is unavailable");
  });

  it("normalizes native capabilities without assuming support", async () => {
    const { bridge } = loadBridge({
      getCapabilities: jest.fn(async () => ({
        llm: { available: true, runtimeVersion: "0.20.0" },
        asr: {},
      })),
      getStorageInfo: jest.fn(async () => ({ availableBytes: 4096, totalBytes: 8192 })),
    });

    const capabilities = await bridge.getAiCapabilities();
    expect(capabilities.llm).toEqual({
      available: true,
      runtimeVersion: "0.20.0",
    });
    expect(capabilities.asr).toEqual({
      available: false,
      reason: "whisper.cpp runtime is unavailable",
      runtimeVersion: undefined,
    });
    await expect(bridge.getAiStorageInfo()).resolves.toEqual({
      availableBytes: 4096,
      totalBytes: 8192,
    });
  });

  it("blocks PDF generation when the native PDF capability is unavailable", async () => {
    const { bridge } = loadBridge({
      getCapabilities: jest.fn(async () => ({ pdf: { available: false } })),
      generatePdf: jest.fn(async () => ({ path: "/unexpected.pdf" })),
    });

    await expect(
      bridge.nativePdfProvider.generate({ title: "Test", blocks: [{ text: "Content" }] }),
    ).rejects.toMatchObject({ name: "AiUnavailableError", capability: "pdf" });
  });

  it("filters streaming events by job id", () => {
    let tokenListener: ((event: { jobId?: string; token?: string }) => void) | undefined;
    const remove = jest.fn();
    const { bridge, rn } = loadBridge();
    rn.DeviceEventEmitter.addListener.mockImplementation((name: string, callback: any) => {
      if (name === "AiTextToken") tokenListener = callback;
      return { remove };
    });

    const onToken = jest.fn();
    const unsubscribe = bridge.subscribeToAiTokens("job-1", onToken);
    tokenListener?.({ jobId: "other", token: "not mine" });
    tokenListener?.({ jobId: "job-1", token: "mine" });

    expect(onToken).toHaveBeenCalledTimes(1);
    expect(onToken).toHaveBeenCalledWith("mine");
    unsubscribe();
    expect(remove).toHaveBeenCalledTimes(1);
  });

  it("returns unknown device status when the native reader is absent", async () => {
    const { bridge } = loadBridge();

    await expect(bridge.getAiDeviceStatus()).resolves.toEqual({
      availableBytes: null,
      totalBytes: null,
      batteryLevel: null,
      isCharging: null,
      lowPowerMode: null,
      thermalStatus: null,
    });
  });

  it("normalizes native battery, thermal and storage readings", async () => {
    const { bridge } = loadBridge({
      getDeviceStatus: jest.fn(async () => ({
        availableBytes: 4096,
        totalBytes: 8192,
        batteryLevel: 42,
        isCharging: false,
        lowPowerMode: true,
        thermalStatus: 1,
      })),
    });

    await expect(bridge.getAiDeviceStatus()).resolves.toEqual({
      availableBytes: 4096,
      totalBytes: 8192,
      batteryLevel: 42,
      isCharging: false,
      lowPowerMode: true,
      thermalStatus: 1,
    });
  });
});
