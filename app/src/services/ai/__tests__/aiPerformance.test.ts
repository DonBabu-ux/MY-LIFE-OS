/*
 * MyLifeOS — AI performance policy tests
 * Copyright (c) 2026 Don Babu. DO NOT remove or modify this notice.
 */

jest.mock("react-native", () => ({
  AppState: {
    currentState: "active",
    addEventListener: jest.fn(() => ({ remove: jest.fn() })),
  },
}));

jest.mock("../nativeBridge", () => ({
  getAiDeviceStatus: jest.fn(),
}));

import { AppState } from "react-native";
import { getAiDeviceStatus } from "../nativeBridge";
import { assertAiWorkAllowed, waitForForeground } from "../aiPerformance";

const rn: any = AppState;
const statusMock: any = getAiDeviceStatus;

const unknownStatus = {
  availableBytes: null,
  totalBytes: null,
  batteryLevel: null,
  isCharging: null,
  lowPowerMode: null,
  thermalStatus: null,
};

describe("AI performance policy", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    rn.currentState = "active";
    statusMock.mockResolvedValue(unknownStatus);
  });

  it("allows work when device readings are unavailable", async () => {
    await expect(assertAiWorkAllowed("llm")).resolves.toMatchObject({ appState: "active" });
  });

  it("defers work when free storage cannot hold the selected model", async () => {
    statusMock.mockResolvedValue({
      ...unknownStatus,
      availableBytes: 512 * 1024 * 1024,
    });

    await expect(assertAiWorkAllowed("llm")).rejects.toThrow("Free storage is too low");
  });

  it("defers work on severe heat, battery saver and low unplugged battery", async () => {
    statusMock.mockResolvedValue({ ...unknownStatus, thermalStatus: 3 });
    await expect(assertAiWorkAllowed("asr")).rejects.toThrow("too warm");

    statusMock.mockResolvedValue({ ...unknownStatus, lowPowerMode: true });
    await expect(assertAiWorkAllowed("asr")).rejects.toThrow("Battery saver");

    statusMock.mockResolvedValue({
      ...unknownStatus,
      batteryLevel: 8,
      isCharging: false,
    });
    await expect(assertAiWorkAllowed("asr")).rejects.toThrow("Battery is too low");

    statusMock.mockResolvedValue({
      ...unknownStatus,
      batteryLevel: 8,
      isCharging: true,
    });
    await expect(assertAiWorkAllowed("asr")).resolves.toBeDefined();
  });

  it("waits for the app to return to the foreground before heavy work", async () => {
    let listener: ((state: string) => void) | undefined;
    const remove = jest.fn();
    rn.addEventListener.mockImplementation((_name: string, callback: (state: string) => void) => {
      listener = callback;
      return { remove };
    });
    rn.currentState = "background";

    const pending = waitForForeground(undefined, 2000);
    let resolved = false;
    pending.then(() => {
      resolved = true;
    });
    await Promise.resolve();
    expect(resolved).toBe(false);

    rn.currentState = "active";
    listener?.("active");
    await expect(pending).resolves.toBeUndefined();
    expect(remove).toHaveBeenCalledTimes(1);
  });
});
